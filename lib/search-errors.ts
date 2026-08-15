import { ApiError } from "@/lib/api-client";
import { OFFLINE, UNEXPECTED, type AuthErrorMessage } from "@/lib/auth-errors";

/**
 * User-facing copy for the search endpoint.
 *
 * Shares `AuthErrorMessage` and the generic answers with `auth-errors.ts` for the
 * same reason the document and org files do — one product should have one way of
 * saying "we can't reach the server".
 *
 * The judgement specific to this screen is **503**, and it is the reason this
 * file exists at all. Search is the one read in the app that depends on a third
 * party being up: the query has to be turned into a vector by a remote model
 * before Postgres can rank anything. When that fails, the temptation is to render
 * the empty state — the screen already has one, and it looks tidy. That would be
 * a lie in the most expensive direction available: it tells someone their
 * organization has nothing written about the thing they asked for, which may be
 * the opposite of the truth, and they act on it by not looking further.
 *
 * "Nothing matched" and "we could not look" are different answers.
 */
export function searchErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 503:
      return {
        title: "Search is temporarily unavailable",
        detail:
          "Your question couldn't be sent to the model that interprets it, so nothing was searched. Your documents are fine — try again in a moment.",
      };
    case 429:
      // Tighter than the rest of the app: 30/minute, because every search is a
      // paid call. Worth its own copy rather than the shared `RATE_LIMITED`,
      // which says "too many attempts" — nobody here was attempting anything,
      // they were searching, and the reason it is limited is worth one sentence.
      return {
        title: "Too many searches",
        detail:
          "Searching runs a language model over your question, so it's rate limited. Wait a few seconds and try again.",
      };
    case 400:
      // `q` lives in the URL so it can be shared and survive a refresh, which
      // also means it can arrive hand-edited, empty, or enormous.
      return {
        title: "That search didn't work",
        detail:
          "The query in the address wasn't something we could search for. Try typing it again.",
      };
    default:
      return UNEXPECTED;
  }
}
