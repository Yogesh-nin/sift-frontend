import { ApiError } from "@/lib/api-client";

/**
 * Turns a thrown error into something worth putting on screen.
 *
 * The backend's own messages are decent, but a few statuses deserve better than a
 * passthrough - and one deserves *worse*: login must not reveal whether an email
 * is registered, so 401 is deliberately vague about which half was wrong.
 */

export interface AuthErrorMessage {
  title: string;
  detail: string;
  /** Distinguishes "we couldn't reach the server" from "the server said no". */
  icon?: "offline";
}

/**
 * The three answers that don't depend on which endpoint was called. Exported so
 * `lib/org-errors.ts` says them identically rather than paraphrasing - "can't
 * reach the server" meaning two different things in one product is worse than
 * either wording.
 */
export const UNEXPECTED: AuthErrorMessage = {
  title: "Something went wrong",
  detail: "Please try again. If it keeps happening, the server may be having trouble.",
};

export const OFFLINE: AuthErrorMessage = {
  title: "Can't reach the server",
  detail:
    "The request never left the browser. Check your connection, and that the API is running and allows this origin.",
  icon: "offline",
};

export const RATE_LIMITED: AuthErrorMessage = {
  title: "Too many attempts",
  detail: "Wait a minute before trying again.",
};

/**
 * A Google sign-in that came back without a token.
 *
 * Reported by bouncing to /login with this flag rather than by rendering a
 * message on the callback page: the only useful next step is to try again, and
 * that lives on the login screen.
 */
const OAUTH_ERROR_PARAM = "error";
const OAUTH_FAILED_VALUE = "google";

export const OAUTH_FAILED_URL = `/login?${OAUTH_ERROR_PARAM}=${OAUTH_FAILED_VALUE}`;

/** Reads the flag above off `searchParams`. Anything else is ignored. */
export function oauthNotice(
  errorParam: string | string[] | undefined,
): AuthErrorMessage | null {
  if (errorParam !== OAUTH_FAILED_VALUE) return null;

  return {
    title: "That Google sign-in didn't complete",
    detail:
      "No access token came back. The sign-in may have been cancelled or timed out - try again, or use your email and password.",
  };
}

export function loginErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 401:
      // Says nothing about whether the account exists. The backend goes to the
      // same trouble - identical message *and* timing - so leaking it here would
      // undo that.
      return {
        title: "Incorrect email or password",
        detail: "Check both and try again.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/**
 * A confirmation link that didn't work.
 *
 * The backend answers 400 identically for unknown, expired, and already-spent
 * tokens - deliberately, since distinguishing them would let someone probe which
 * tokens exist. So there is one message here, not three, and it names the remedy
 * rather than the cause: ask for a new link.
 */
export function verifyEmailErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 400:
      return {
        title: "That link didn't work",
        detail:
          "Confirmation links last 24 hours and can only be used once. Sign in and ask for a new one.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/** Asking for a fresh confirmation link. */
export function resendVerificationErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 400:
      // The server's own 60-second cooldown. Reachable despite the client-side
      // one - a second tab, or a link sent at signup that this page never saw.
      return {
        title: "A link was just sent",
        detail:
          "Check your inbox, including spam. You can ask for another in a minute.",
      };
    case 409:
      return {
        title: "Already confirmed",
        detail: "This address is confirmed - reload the page to catch up.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

export function signupErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 409:
      // Covers two cases the backend distinguishes only by message: the email is
      // taken, or the invitation was already used.
      return {
        title: "That didn't go through",
        detail: error.message,
      };
    case 403:
      return {
        title: "This invitation is for a different email",
        detail:
          "An invitation can only be accepted by the address it was sent to. Sign up with that address, or ask for a new invitation.",
      };
    case 404:
      return {
        title: "Invitation not found",
        detail: "The link may be mistyped or the invitation may have been withdrawn.",
      };
    case 400:
      return { title: "Check the details above", detail: error.message };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}
