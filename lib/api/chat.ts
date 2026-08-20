import { ApiError, apiStream, api } from "@/lib/api-client";
import { readSseFrames } from "@/lib/sse";
import type {
  AskPayload,
  ChatAnswer,
  ChatSession,
  ChatSessionDetail,
  ChatSessionList,
  CreateChatSessionPayload,
  ListChatSessionsParams,
  RenameChatSessionPayload,
} from "@/lib/api-types";

/**
 * The chat endpoints, as plain functions. No React, no navigation.
 *
 * Nested under `/orgs/:orgId` like documents and search, for the same reason: the
 * backend's membership guard keys off that path parameter, so a flat route could
 * not be membership-checked at all. Chat quotes document text back, so it
 * inherits search's exposure exactly.
 *
 * **The failure that is specific to this feature is 404.** A session belongs to
 * *one user*, not to the organization - a colleague's session id answers 404 even
 * though they are in the same org, deliberately, because a 403 would confirm the
 * session exists and let someone enumerate their colleagues' conversations. So a
 * 404 here is never "wrong org" and must never be dressed up as one; it means the
 * conversation is gone, or was never yours.
 */

/** `GET /orgs/:orgId/chat/sessions` - your sessions in this org, most recent activity first. */
export function listChatSessions(
  orgId: string,
  { limit, cursor }: ListChatSessionsParams = {},
): Promise<ChatSessionList> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.set("limit", String(limit));
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();

  return api.get<ChatSessionList>(
    `/orgs/${orgId}/chat/sessions${query ? `?${query}` : ""}`,
  );
}

/**
 * `GET /orgs/:orgId/chat/sessions/:sessionId` - the session and its full transcript.
 *
 * Not paginated, and it does not need to be: the backend caps a session at 200
 * turns, which bounds this response by construction.
 */
export function getChatSession(
  orgId: string,
  sessionId: string,
): Promise<ChatSessionDetail> {
  return api.get<ChatSessionDetail>(
    `/orgs/${orgId}/chat/sessions/${sessionId}`,
  );
}

/**
 * `POST /orgs/:orgId/chat/sessions` - starts an empty session.
 *
 * Called with no title on purpose: the backend derives one from the first
 * question, and asking someone to name a conversation that does not exist yet is
 * a form nobody wants to fill in.
 */
export function createChatSession(
  orgId: string,
  payload: CreateChatSessionPayload = {},
): Promise<ChatSession> {
  return api.post<ChatSession>(`/orgs/${orgId}/chat/sessions`, payload);
}

/** `PATCH /orgs/:orgId/chat/sessions/:sessionId` - returns the session *with* its transcript. */
export function renameChatSession(
  orgId: string,
  sessionId: string,
  payload: RenameChatSessionPayload,
): Promise<ChatSessionDetail> {
  return api.patch<ChatSessionDetail>(
    `/orgs/${orgId}/chat/sessions/${sessionId}`,
    payload,
  );
}

/** `DELETE /orgs/:orgId/chat/sessions/:sessionId` - messages cascade. Permanent, and there is no restore. */
export function deleteChatSession(
  orgId: string,
  sessionId: string,
): Promise<void> {
  return api.delete<void>(`/orgs/${orgId}/chat/sessions/${sessionId}`);
}

/**
 * The connection ended before the answer did.
 *
 * Its own type because it is genuinely a different event from "we could not
 * reach the server": the question *was* asked, the model *was* running, and the
 * backend treats the dropped socket as an abandoned turn and persists nothing.
 * Telling someone they are offline when they watched half an answer arrive would
 * be both wrong and unhelpful - the useful sentence is "ask again".
 */
export class ChatStreamInterrupted extends ApiError {
  constructor() {
    super(0, "The answer stopped before it was finished.");
    this.name = "ChatStreamInterrupted";
  }
}

export interface AskOptions {
  /** Called for each text delta, in order. Append - never replace. */
  onDelta: (text: string) => void;
  /** Hangs up. The backend stops generating and records nothing. */
  signal?: AbortSignal;
}

/**
 * `POST /orgs/:orgId/chat/sessions/:sessionId/messages` - ask, and stream the answer.
 *
 * ## The one thing to understand about this call
 *
 * **It has two error channels, and which one a failure uses depends only on
 * whether the response headers had been sent yet.** Everything the backend can
 * check cheaply - that the session is yours, that the session is not at its turn
 * cap, that you are inside the rate limit, that the question is a question - is
 * checked before the first byte, so those arrive as ordinary JSON with a real
 * status code and become an `ApiError` from `apiStream`. Once the model starts
 * producing tokens the status line is spent: the response already said `200`, so
 * a failure after that point can only be reported *inside* the stream, as a
 * terminal `error` event carrying the same `{ statusCode, message }` envelope.
 *
 * Both are re-raised here as one `ApiError` with the real status, so callers see
 * a single failure mode and `lib/chat-errors.ts` needs only one mapping. What the
 * caller must not do is assume a 200 means success - a stream can carry a 503.
 *
 * A stream that simply stops, with neither `done` nor `error`, is the third case:
 * `ChatStreamInterrupted`.
 */
export async function askQuestion(
  orgId: string,
  sessionId: string,
  payload: AskPayload,
  { onDelta, signal }: AskOptions,
): Promise<ChatAnswer> {
  const response = await apiStream(
    "POST",
    `/orgs/${orgId}/chat/sessions/${sessionId}/messages`,
    { body: payload, signal },
  );

  // `apiStream` guarantees a body; the check narrows the type rather than
  // asserting it away.
  if (!response.body) throw new ChatStreamInterrupted();

  for await (const frame of readSseFrames(response.body)) {
    switch (frame.event) {
      case "delta": {
        const { text } = parseFrameData<{ text: string }>(frame.data);
        // A delta is JSON rather than raw text so that a newline inside an
        // answer - which markdown produces constantly - can't be read as a
        // frame boundary.
        if (typeof text === "string") onDelta(text);
        break;
      }

      case "done":
        // Returning here ends the generator, which cancels the reader and
        // closes the socket. The server has already finished writing.
        return parseFrameData<ChatAnswer>(frame.data);

      case "error": {
        const body = parseFrameData<{ statusCode?: number; message?: string }>(
          frame.data,
        );
        throw new ApiError(
          body.statusCode ?? 500,
          body.message ?? "The assistant failed to answer.",
          body,
        );
      }

      // Anything else is a frame type this client doesn't know. Ignoring it is
      // the spec's own instruction and keeps an added event type from breaking
      // a deployed frontend.
    }
  }

  throw new ChatStreamInterrupted();
}

/** A frame whose payload isn't JSON is a broken stream, not a partial answer. */
function parseFrameData<T>(data: string): T {
  try {
    return JSON.parse(data) as T;
  } catch {
    throw new ApiError(0, "The answer stream was malformed.", data);
  }
}
