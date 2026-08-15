import type { Page } from "@playwright/test";
import { ORG_ID } from "./auth";
import { DOCUMENT_ID } from "./documents";

/**
 * Fixtures and route mocks for the chat screens.
 *
 * The route-matching notes in `documents.ts` all apply. One addition specific to
 * these URLs: `**​/api/v1/orgs/<id>/chat/sessions/<sid>` does **not** match
 * `.../sessions/<sid>/messages` — a `*` in a Playwright glob does not cross a
 * `/` — so the transcript and the ask endpoint are always separate routes, which
 * is what lets a spec answer one and fail the other.
 *
 * ## What these mocks can and cannot prove about streaming
 *
 * `route.fulfill` delivers a body in one piece, so an SSE response mocked here
 * arrives as a single chunk. That exercises the framing, the event dispatch, and
 * the ordering of `delta`/`done`/`error` — but **not** the two things
 * `lib/sse.ts` guards against at the byte level: a frame split across TCP chunks,
 * and a multi-byte character split across them. Those are unreachable from
 * Playwright's routing and are covered by the parser's own construction rather
 * than by a spec here. Worth knowing before adding a test that claims to prove
 * incremental rendering: what it would really be proving is that the whole answer
 * arrived at once.
 */

export const SESSION_ID = "session-1";
export const TURN_LIMIT = 200;

/** One session in the list envelope's shape. Overrides go on the outside. */
export function chatSession(overrides: Record<string, unknown> = {}) {
  return {
    id: SESSION_ID,
    title: "Parental leave",
    turnCount: 2,
    turnLimit: TURN_LIMIT,
    createdAt: "2026-08-14T09:00:00.000Z",
    updatedAt: "2026-08-14T09:05:00.000Z",
    ...overrides,
  };
}

/** One citation, in the backend's shape — including the `score` the UI must never render. */
export function citation(overrides: Record<string, unknown> = {}) {
  return {
    marker: 1,
    chunkId: "chunk-1",
    documentId: DOCUMENT_ID,
    documentTitle: "Employee Handbook",
    chunkIndex: 2,
    // Kept in the fixture precisely so a spec can assert it never appears: a
    // correctly refused question has scored *higher* than a correctly answered
    // one, so the number carries no confidence worth rendering.
    score: 0.7311,
    stale: false,
    ...overrides,
  };
}

/** A transcript message. */
export function chatMessage(overrides: Record<string, unknown> = {}) {
  return {
    id: "message-1",
    role: "USER",
    content: "How much parental leave do we get?",
    citations: [],
    createdAt: "2026-08-14T09:04:00.000Z",
    ...overrides,
  };
}

/** The session with its transcript — what `GET .../sessions/:id` answers. */
export function chatSessionDetail(overrides: Record<string, unknown> = {}) {
  return {
    ...chatSession(),
    messages: [],
    ...overrides,
  };
}

/**
 * Serialises SSE frames exactly as the backend writes them.
 *
 * Every `data:` is JSON, deltas included — the backend does that so a newline
 * inside an answer can't be read as a frame boundary, and a fixture that emitted
 * raw text would be testing a protocol the server doesn't speak.
 */
export function sseBody(frames: { event: string; data: unknown }[]): string {
  return frames
    .map(({ event, data }) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    .join("");
}

/** The `done` payload — the only place the persisted message ids appear. */
export function doneEvent(overrides: Record<string, unknown> = {}) {
  return {
    event: "done",
    data: {
      sessionId: SESSION_ID,
      userMessageId: "message-user-1",
      assistantMessageId: "message-assistant-1",
      content: "Staff expecting a child may take up to 26 weeks at full pay. [1]",
      citations: [citation()],
      model: "gemini-3.7-flash",
      ...overrides,
    },
  };
}

/** `GET /orgs/:orgId/chat/sessions` and `POST` on the same URL, told apart by method. */
export async function mockChatSessions(
  page: Page,
  {
    sessions = [chatSession()],
    created = chatSession({ id: SESSION_ID, title: null, turnCount: 0 }),
    nextCursor = null as string | null,
  } = {},
) {
  const handler = (route: import("@playwright/test").Route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 201, json: created })
      : route.fulfill({ json: { data: sessions, nextCursor } });

  // The list always sends `?limit=20`; the create is a bare POST to the same
  // path. Both patterns are needed — neither matches the other's URL.
  await page.route(`**/api/v1/orgs/${ORG_ID}/chat/sessions?*`, handler);
  await page.route(`**/api/v1/orgs/${ORG_ID}/chat/sessions`, handler);
}

/** `GET|PATCH|DELETE /orgs/:orgId/chat/sessions/:sessionId`. */
export async function mockChatSession(
  page: Page,
  detail: unknown,
  { renamed }: { renamed?: unknown } = {},
) {
  await page.route(
    `**/api/v1/orgs/${ORG_ID}/chat/sessions/${SESSION_ID}`,
    (route) => {
      switch (route.request().method()) {
        case "PATCH":
          return route.fulfill({ json: renamed ?? detail });
        case "DELETE":
          return route.fulfill({ status: 204, body: "" });
        default:
          return route.fulfill({ json: detail });
      }
    },
  );
}

/** A JSON error in the backend's envelope, for any chat URL. */
export async function mockChatFailure(
  page: Page,
  {
    url,
    method = "GET",
    status,
    message,
  }: { url: string; method?: string; status: number; message: string },
) {
  await page.route(url, (route) =>
    route.request().method() === method
      ? route.fulfill({
          status,
          json: { statusCode: status, message, error: "Error" },
        })
      : route.fallback(),
  );
}

/**
 * `POST .../sessions/:id/messages` — the answer stream.
 *
 * Note the content type: the client asks for `text/event-stream` and parses the
 * body itself, so a fixture that answered JSON would be testing nothing the real
 * endpoint does.
 */
export async function mockAsk(
  page: Page,
  frames: { event: string; data: unknown }[],
) {
  await page.route(
    `**/api/v1/orgs/${ORG_ID}/chat/sessions/${SESSION_ID}/messages`,
    (route) =>
      route.fulfill({
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
        body: sseBody(frames),
      }),
  );
}

/** Records every ask the screen makes, to count them — or prove there were none. */
export async function recordAsks(page: Page): Promise<string[]> {
  const calls: string[] = [];

  await page.route(
    `**/api/v1/orgs/${ORG_ID}/chat/sessions/${SESSION_ID}/messages`,
    (route) => {
      calls.push(route.request().url());
      return route.fulfill({
        status: 200,
        headers: { "Content-Type": "text/event-stream; charset=utf-8" },
        body: sseBody([doneEvent()]),
      });
    },
  );

  return calls;
}

export const chatUrl = `/orgs/${ORG_ID}/chat`;
export const sessionUrl = `${chatUrl}/${SESSION_ID}`;
