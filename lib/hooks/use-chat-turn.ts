"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { askQuestion } from "@/lib/api/chat";
import { isAbortError } from "@/lib/api-client";
import { chatErrorMessage } from "@/lib/chat-errors";
import { queryKeys } from "@/lib/query-keys";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import type { ChatAnswer, ChatSessionDetail } from "@/lib/api-types";

/**
 * The turn in flight: one question, and the answer assembling itself.
 *
 * This is *not* server state and is deliberately not in the query cache. It is a
 * question that has been asked and an answer that does not exist yet — the
 * backend persists neither until the stream completes, in one transaction, on
 * purpose (a question stored without its answer would be a hole in the transcript
 * that every later turn replays as history). So while it is streaming, this
 * object is the only place the turn exists anywhere, and when it lands the
 * transcript takes over and this is thrown away.
 */
export interface ActiveTurn {
  sessionId: string;
  /** Rendered immediately, before a single token comes back, so the question never appears to vanish. */
  question: string;
  /** The deltas so far. Grows; never replaced. */
  answer: string;
  status: "streaming" | "failed";
  error: AuthErrorMessage | null;
}

export interface ChatTurnModel {
  /** The turn in flight or just failed, whichever session it belongs to. Null when idle. */
  turn: ActiveTurn | null;
  /** One turn at a time, across every session. See `ask`. */
  busy: boolean;
  ask: (sessionId: string, question: string) => void;
  /** Re-asks the failed question. Safe: a failed turn changed nothing server-side. */
  retry: () => void;
  /** Drops a failed turn without re-asking. */
  dismiss: () => void;
}

/**
 * Owns the streaming turn.
 *
 * ## Why this lives above the screen rather than inside it
 *
 * It is mounted by the chat *layout*, so it survives the navigation from
 * `/chat` to `/chat/[sessionId]`. That is load-bearing rather than tidy. A first
 * question has to create a session before it can be asked, which means the user
 * types on one route and the answer belongs to another — and if this state lived
 * in the page, the push would unmount the component mid-stream, abort the fetch,
 * and the backend would discard a turn it was already generating and being paid
 * for. Hosting it in the layout means the navigation happens *underneath* an
 * open connection.
 *
 * The same property covers a smaller case for free: switching to another
 * conversation while an answer is generating no longer throws it away. The turn
 * keeps streaming, the sidebar can say so, and the transcript is complete when
 * you come back.
 *
 * ## One turn at a time
 *
 * `busy` is global, not per-session, and that is a product decision as much as a
 * technical one. The ask endpoint allows 10 questions a minute because each one
 * is an embedding call plus a generation call — the most expensive request this
 * API serves. Two answers racing into two transcripts is also not something
 * anybody is reading.
 *
 * ## What a failure means here
 *
 * Nothing was written. The backend commits both messages and the turn count in a
 * single transaction *after* the stream finishes, so a failed or abandoned turn
 * leaves the session byte-identical to how it started. That is why `retry` can
 * simply ask again with no cleanup, and why the copy in `chat-errors.ts` says so.
 */
export function useChatTurnState(orgId: string): ChatTurnModel {
  const queryClient = useQueryClient();
  const [turn, setTurn] = useState<ActiveTurn | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const mutation = useMutation({
    mutationFn: ({
      sessionId,
      question,
    }: {
      sessionId: string;
      question: string;
    }) => {
      const controller = new AbortController();
      abortRef.current = controller;

      return askQuestion(
        orgId,
        sessionId,
        { question },
        {
          signal: controller.signal,
          // Appending in a functional update rather than off a captured value:
          // deltas arrive faster than React re-renders, so reading `turn` here
          // would drop every token that landed between two paints.
          onDelta: (text) =>
            setTurn((current) =>
              current && current.status === "streaming"
                ? { ...current, answer: current.answer + text }
                : current,
            ),
        },
      );
    },

    onSuccess: (answer: ChatAnswer, { sessionId, question }) => {
      applyCompletedTurn(queryClient, orgId, sessionId, question, answer);
      // Cleared in the same batch as the cache write above, so the streaming
      // bubble is replaced by the persisted message in one paint rather than
      // flickering through a frame with neither.
      setTurn(null);
    },

    onError: (error) => {
      // An abort is this app hanging up — on unmount, or on a deliberate stop.
      // There is nothing to report and nothing was saved.
      if (isAbortError(error)) {
        setTurn(null);
        return;
      }
      setTurn((current) =>
        current
          ? { ...current, status: "failed", error: chatErrorMessage(error) }
          : current,
      );
    },

    onSettled: () => {
      abortRef.current = null;
    },
  });

  // Leaving chat entirely: hang up, so the backend stops generating instead of
  // streaming into a socket nobody is holding. It records nothing for an
  // abandoned turn, which is the behaviour we want — an answer nobody will read
  // should not cost tokens or land in a transcript.
  useEffect(() => () => abortRef.current?.abort(), []);

  const busy = mutation.isPending;

  const ask = useCallback(
    (sessionId: string, question: string) => {
      const trimmed = question.trim();
      if (!trimmed || busy) return;

      setTurn({
        sessionId,
        question: trimmed,
        answer: "",
        status: "streaming",
        error: null,
      });
      mutation.mutate({ sessionId, question: trimmed });
    },
    [busy, mutation],
  );

  return {
    turn,
    busy,
    ask,
    retry: () => {
      if (turn && turn.status === "failed") ask(turn.sessionId, turn.question);
    },
    dismiss: () => setTurn(null),
  };
}

/**
 * Writes a finished turn into the transcript.
 *
 * This patch is the same kind of exception as the re-embed one in
 * `use-document-mutations.ts`, and it holds for the same reason: **the `done`
 * event invents nothing.** Both message ids, the answer text and the citations
 * are server-assigned and already committed by the time it arrives, so writing
 * them into the cache is recording a fact, not predicting one. The alternative —
 * invalidating and refetching — would throw away an answer already in hand and
 * make the user watch it arrive twice.
 *
 * The one locally-supplied field is `createdAt`, because `ChatAnswerDto` does not
 * carry the database's timestamps. It is used for nothing but ordering within an
 * array that is already in order, no message renders its own time, and the next
 * fetch of this transcript replaces it with the real value.
 *
 * ## The read that has to be got out of the way first
 *
 * A transcript fetch issued *before* this turn was committed would answer without
 * it — the backend writes both messages only once the stream ends. If such a read
 * were still in flight, its response would land on top of the patch below and
 * quietly delete the answer from the screen, seconds after the user watched it
 * arrive. So any in-flight read is cancelled, and if there is no cached
 * transcript to patch at all, the entry is invalidated instead: refetching now is
 * safe, because now the server has the turn. Constructing a one-turn conversation
 * out of thin air is the option not taken — it would hide every earlier turn.
 */
function applyCompletedTurn(
  queryClient: QueryClient,
  orgId: string,
  sessionId: string,
  question: string,
  answer: ChatAnswer,
): void {
  const key = queryKeys.chatSession(orgId, sessionId);
  const now = new Date().toISOString();

  void queryClient.cancelQueries({ queryKey: key });

  if (queryClient.getQueryData<ChatSessionDetail>(key) === undefined) {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.chatSessionList(orgId),
    });
    return;
  }

  queryClient.setQueryData<ChatSessionDetail>(
    key,
    (current) =>
      current
        ? {
            ...current,
            // Present only on the first turn, when the backend derived a title
            // from the question — which is exactly when the sidebar is showing
            // "New conversation" and wants replacing.
            title: answer.title ?? current.title,
            turnCount: current.turnCount + 1,
            updatedAt: now,
            messages: [
              ...current.messages,
              {
                id: answer.userMessageId,
                role: "USER" as const,
                content: question,
                citations: [],
                createdAt: now,
              },
              {
                id: answer.assistantMessageId,
                role: "ASSISTANT" as const,
                content: answer.content,
                citations: answer.citations,
                createdAt: now,
              },
            ],
          }
        : current,
  );

  // The sidebar: this session's title may have just been derived, and taking a
  // turn moves it to the top of an `updatedAt` ordering. Where it lands depends
  // on the cursor walk, so this is an invalidation rather than a patch.
  void queryClient.invalidateQueries({
    queryKey: queryKeys.chatSessionList(orgId),
  });
}
