import { ApiError } from "@/lib/api-client";

/**
 * Turns a thrown error into something worth putting on screen.
 *
 * The backend's own messages are decent, but a few statuses deserve better than a
 * passthrough — and one deserves *worse*: login must not reveal whether an email
 * is registered, so 401 is deliberately vague about which half was wrong.
 */

export interface AuthErrorMessage {
  title: string;
  detail: string;
  /** Distinguishes "we couldn't reach the server" from "the server said no". */
  icon?: "offline";
}

const UNEXPECTED: AuthErrorMessage = {
  title: "Something went wrong",
  detail: "Please try again. If it keeps happening, the server may be having trouble.",
};

const OFFLINE: AuthErrorMessage = {
  title: "Can't reach the server",
  detail:
    "The request never left the browser. Check your connection, and that the API is running and allows this origin.",
  icon: "offline",
};

const RATE_LIMITED: AuthErrorMessage = {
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
      "No access token came back. The sign-in may have been cancelled or timed out — try again, or use your email and password.",
  };
}

export function loginErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 401:
      // Says nothing about whether the account exists. The backend goes to the
      // same trouble — identical message *and* timing — so leaking it here would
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
