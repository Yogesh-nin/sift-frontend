import { ApiError } from "@/lib/api-client";
import {
  OFFLINE,
  RATE_LIMITED,
  UNEXPECTED,
  type AuthErrorMessage,
} from "@/lib/auth-errors";

/**
 * User-facing copy for the document endpoints.
 *
 * Shares `AuthErrorMessage` and the three generic answers with `auth-errors.ts`,
 * for the same reason `org-errors.ts` does: "can't reach the server" meaning two
 * different things in one product is worse than either wording.
 *
 * The recurring judgement here is about **403 and 404**, which mean something
 * narrower on these routes than they do anywhere else in the app:
 *
 *   403  you can read this document but didn't write it, and you're not an admin.
 *        It is *not* a membership problem — so it must never reach the global
 *        403 → /orgs redirect, or a member gets ejected from their own org for
 *        clicking Edit on a colleague's page.
 *   404  no document with that id *in this organization* — which is also the
 *        answer for one belonging to another tenant. The copy has to cover both
 *        without implying the second, since that's the leak the backend closed.
 */

/**
 * The conflict payload the backend hands back with a 409, once it's been checked.
 *
 * Read defensively rather than asserted: this crosses the network, and a UI that
 * throws while rendering an error message turns a recoverable conflict into a
 * blank screen with the user's unsaved work still in the textarea.
 */
export interface ConflictInfo {
  currentVersion: number;
  updatedAt: string | null;
}

export function conflictInfo(error: unknown): ConflictInfo | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;

  const details = (error.body as { details?: Record<string, unknown> } | undefined)
    ?.details;
  const currentVersion = details?.currentVersion;
  if (typeof currentVersion !== "number") return null;

  const updatedAt = details?.updatedAt;
  return {
    currentVersion,
    updatedAt: typeof updatedAt === "string" ? updatedAt : null,
  };
}

/** Whether a failed save was a lost-update conflict, which gets its own UI. */
export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

/** The org's document ceiling, if that's what a create ran into. */
export function quotaLimit(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 402) return null;

  const details = (error.body as { details?: Record<string, unknown> } | undefined)
    ?.details;
  return typeof details?.limit === "number" ? details.limit : null;
}

/** Loading the document list. */
export function documentListErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 400:
      // Reachable through a hand-edited URL: a cursor from the other sort order,
      // or a limit out of range. The remedy is the same either way.
      return {
        title: "That link didn't work",
        detail:
          "The list parameters in the address weren't valid. Start again from the documents list.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/** Opening one document. */
export function documentReadErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 404:
      // Deliberately covers "deleted" and "belongs to another organization"
      // without distinguishing them — the backend answers both identically so
      // that document ids can't be probed across tenants, and copy that guessed
      // would undo it.
      return {
        title: "This document isn't here",
        detail:
          "It may have been deleted, or the link may belong to a different organization.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/** Creating a document. */
export function documentCreateErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  const limit = quotaLimit(error);
  if (limit !== null) {
    return {
      title: "This organization is full",
      detail: `An organization can hold ${limit.toLocaleString("en")} documents. Delete some to make room — your draft is still here.`,
    };
  }

  switch (error.status) {
    case 400:
      return { title: "Check the document", detail: error.message };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/**
 * Saving an edit.
 *
 * 409 is deliberately absent: a conflict is not an error message, it is a choice
 * the person editing has to make about their own unsaved work, and it gets a
 * dedicated UI. Callers check `isConflict` before reaching for this.
 */
export function documentSaveErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 403:
      return {
        title: "You can't edit this document",
        detail:
          "Only the person who wrote it, or an admin or owner, can. Your role may have changed since this page loaded.",
      };
    case 404:
      return {
        title: "This document is gone",
        detail:
          "It was deleted while you were editing. Your text is still on screen — copy anything you need before leaving.",
      };
    case 400:
      return { title: "Check the document", detail: error.message };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/** Deleting a document. */
export function documentDeleteErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 403:
      return {
        title: "You can't delete this document",
        detail:
          "Only the person who wrote it, or an admin or owner, can. Your role may have changed since this page loaded.",
      };
    case 404:
      return {
        title: "Already gone",
        detail: "Someone else deleted this document. Reload to catch up.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}
