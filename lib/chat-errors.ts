import { ApiError } from "@/lib/api-client";
import { OFFLINE, UNEXPECTED, type AuthErrorMessage } from "@/lib/auth-errors";
import { ChatStreamInterrupted } from "@/lib/api/chat";

/**
 * User-facing copy for the chat endpoints.
 *
 * Shares `AuthErrorMessage` and the generic answers with `auth-errors.ts`, like
 * the org, document and search files — one product, one way of saying "we can't
 * reach the server".
 *
 * Three judgements are specific to chat:
 *
 * **404 is not a wrong-organization error.** Sessions are private to the person
 * who started them, so the backend answers 404 for a session belonging to a
 * colleague in the same org — on purpose, since a 403 would confirm it exists.
 * The only honest sentence is that this conversation isn't there.
 *
 * **409 is not a fault.** It means this conversation has hit its 200-turn cap.
 * Nothing is broken and nothing was lost; the action is to start a new one, which
 * is what the copy says.
 *
 * **A failed turn cost the user nothing, and saying so matters.** The backend
 * writes both messages in one transaction *after* the answer completes, so a
 * failure leaves the session exactly as it was — no half-turn, no orphaned
 * question in the transcript. Asking again is genuinely safe, which is not
 * obvious from watching an answer break off mid-sentence.
 */
export function chatErrorMessage(error: unknown): AuthErrorMessage {
  // Checked before the generic status-0 branch: this one *did* reach the server.
  if (error instanceof ChatStreamInterrupted) {
    return {
      title: "The answer stopped early",
      detail:
        "The connection dropped before the assistant finished. Nothing was saved to this conversation — ask again.",
    };
  }

  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 404:
      return {
        title: "This conversation isn't here",
        detail:
          "It may have been deleted. Conversations are private to whoever started them, so a link to someone else's won't open for you.",
      };
    case 409:
      return {
        title: "This conversation is full",
        detail:
          "A conversation holds 200 turns. Start a new one — the assistant reads your documents fresh each time, so nothing is lost by moving.",
      };
    case 429:
      // Tighter than anything else in the app: 10/minute. One turn is an
      // embedding call plus a generation call, which the global limit was never
      // sized for.
      return {
        title: "Too many questions at once",
        detail:
          "Each question runs a language model over your documents, so it's rate limited. Wait a few seconds and ask again.",
      };
    case 503:
      return {
        title: "The assistant is unavailable",
        detail:
          "The model that answers questions couldn't be reached, so nothing was asked. Your documents are fine — try again in a moment.",
      };
    case 400:
      return {
        title: "That question couldn't be sent",
        detail:
          "It was either empty or too long. Questions are capped at 4,000 characters — anything longer belongs in a document.",
      };
    case 500:
      return {
        title: "The assistant failed to answer",
        detail:
          "Something went wrong while generating the answer. Nothing was saved to this conversation, so asking again is safe.",
      };
    default:
      return UNEXPECTED;
  }
}
