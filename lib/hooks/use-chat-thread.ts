"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useChatTurn } from "@/components/chat/chat-turn-provider";
import {
  useChatSession,
  useDeleteChatSession,
  useRenameChatSession,
} from "./use-chat-sessions";
import { chatErrorMessage } from "@/lib/chat-errors";
import { UNTITLED_SESSION } from "@/lib/chat-config";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import type { ActiveTurn } from "./use-chat-turn";
import type { ChatMessage } from "@/lib/api-types";

/**
 * Everything one conversation's screen does. No JSX.
 *
 * The streaming turn is *not* owned here — it comes from the chat layout's
 * provider, because it has to outlive this screen's mount (see
 * `use-chat-turn.ts`). What this hook does is decide whether the turn in flight
 * belongs to *this* conversation, which is the only question the transcript has
 * to answer about it: an answer generating for another session keeps streaming,
 * but it is that session's transcript it belongs in.
 */
export interface ChatThreadModel {
  title: string;
  /** Null while loading, and while the title is still being derived from the first question. */
  isUntitled: boolean;

  messages: ChatMessage[];
  loading: boolean;
  loadError: AuthErrorMessage | null;
  retryLoad: () => void;

  /** The in-flight or failed turn, but only if it is this conversation's. */
  turn: ActiveTurn | null;
  /** A turn is streaming somewhere — possibly in another conversation. Sending waits either way. */
  busy: boolean;
  ask: (question: string) => void;
  retryTurn: () => void;
  dismissTurn: () => void;

  /** The 200-turn cap has been reached; the next question would be a 409. */
  atTurnLimit: boolean;
  /** Non-null when the cap is close enough to be worth mentioning. */
  turnsRemaining: number | null;

  renaming: boolean;
  startRename: () => void;
  cancelRename: () => void;
  saveTitle: (title: string) => void;
  renameSaving: boolean;
  renameError: AuthErrorMessage | null;

  confirmingDelete: boolean;
  setConfirmingDelete: (open: boolean) => void;
  confirmDelete: () => void;
  deleting: boolean;
  deleteError: AuthErrorMessage | null;
}

/**
 * How close to the cap the screen starts saying so.
 *
 * The backend exposes `turnLimit` precisely so a client can warn before the
 * refusal rather than after — being told a conversation is full *as* you press
 * send, having typed the question, is the failure this avoids.
 */
const TURNS_REMAINING_WARNING = 10;

export function useChatThread(
  orgId: string,
  sessionId: string,
): ChatThreadModel {
  const router = useRouter();
  const session = useChatSession(orgId, sessionId);
  const chatTurn = useChatTurn();

  const rename = useRenameChatSession(orgId, sessionId);
  const remove = useDeleteChatSession(orgId);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const detail = session.data;
  const turnsUsed = detail?.turnCount ?? 0;
  const turnLimit = detail?.turnLimit ?? Infinity;
  const remaining = turnLimit - turnsUsed;
  const atTurnLimit = detail !== undefined && remaining <= 0;

  // The turn belongs to this screen only if it belongs to this session. A turn
  // generating elsewhere still sets `busy` — one at a time, application-wide —
  // but must not appear in this transcript.
  const turn =
    chatTurn.turn?.sessionId === sessionId ? chatTurn.turn : null;

  return {
    title: detail?.title ?? UNTITLED_SESSION,
    isUntitled: detail?.title == null,

    messages: detail?.messages ?? [],
    // `isLoading`, not `isFetching`: a background refetch of a transcript that is
    // already on screen must not replace it with a spinner.
    loading: session.isLoading,
    loadError: session.error ? chatErrorMessage(session.error) : null,
    retryLoad: () => void session.refetch(),

    turn,
    busy: chatTurn.busy,
    ask: (question) => chatTurn.ask(sessionId, question),
    retryTurn: chatTurn.retry,
    dismissTurn: chatTurn.dismiss,

    atTurnLimit,
    turnsRemaining:
      detail !== undefined &&
      remaining > 0 &&
      remaining <= TURNS_REMAINING_WARNING
        ? remaining
        : null,

    renaming,
    startRename: () => setRenaming(true),
    cancelRename: () => {
      setRenaming(false);
      rename.reset();
    },
    saveTitle: (title: string) => {
      const trimmed = title.trim();
      // An unchanged or empty title is a cancel, not a request. The backend
      // rejects the empty one with a 400, and there is no reason to spend the
      // round trip finding that out.
      if (!trimmed || trimmed === detail?.title) {
        setRenaming(false);
        return;
      }
      rename.mutate(
        { title: trimmed },
        { onSuccess: () => setRenaming(false) },
      );
    },
    renameSaving: rename.isPending,
    renameError: rename.error ? chatErrorMessage(rename.error) : null,

    confirmingDelete,
    setConfirmingDelete: (open) => {
      setConfirmingDelete(open);
      if (!open) remove.reset();
    },
    confirmDelete: () =>
      remove.mutate(sessionId, {
        // `replace`, not `push`: the deleted conversation's URL is now a 404, and
        // leaving it in history means the Back button lands on an error.
        onSuccess: () => router.replace(`/orgs/${orgId}/chat`),
      }),
    deleting: remove.isPending,
    deleteError: remove.error ? chatErrorMessage(remove.error) : null,
  };
}
