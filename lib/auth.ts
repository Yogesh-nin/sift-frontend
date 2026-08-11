/**
 * Token storage.
 *
 * The backend issues a *pair* (docs/auth.md, "Two tokens, two different jobs") and
 * sets no cookie, so both live client-side:
 *
 *   accessToken   short-lived (15 min) JWT, sent on every request, not revocable
 *   refreshToken  opaque 30-day credential, sent only to /auth/refresh and /auth/logout
 *
 * They are stored together, written together, and cleared together — a half-written
 * pair is worse than none, because an access token with no refresh token strands the
 * session at the 15-minute mark with no way out but a silent logout.
 *
 * `expiresAt` is derived from the response's `expiresIn` at the moment it arrives,
 * rather than parsed out of the JWT. The server already told us the lifetime; decoding
 * a token the client is not allowed to verify would be reading a claim we cannot trust
 * for a number we were handed anyway.
 *
 * Known trade-off: localStorage is readable by any script on the origin, so this is
 * XSS-exposed in a way an httpOnly cookie would not be. Splitting the pair (refresh in
 * a cookie, access in memory) is the usual answer, and it needs a backend that sets one.
 * Nothing outside this module touches storage, so that change lands here alone.
 */

const ACCESS_TOKEN_KEY = "sift.accessToken";
const REFRESH_TOKEN_KEY = "sift.refreshToken";
const EXPIRES_AT_KEY = "sift.expiresAt";

/** Fired on token change so React state can react to login/logout. */
const TOKEN_CHANGED_EVENT = "sift:token-changed";

/**
 * Treat the access token as expired this long before it really is.
 *
 * Covers the round trip of the request about to be sent plus any clock skew between
 * this machine and the server — without it, a token with 200 ms left passes the check
 * and then 401s on arrival.
 */
const EXPIRY_SKEW_MS = 60_000;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

/** Server components and SSR have no localStorage — treat that as "no token". */
function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function read(key: string): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Safari private mode and similar can throw on access.
    return null;
  }
}

function notifyTokenChange(): void {
  window.dispatchEvent(new Event(TOKEN_CHANGED_EVENT));
}

export function getAccessToken(): string | null {
  return read(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return read(REFRESH_TOKEN_KEY);
}

export function getTokens(): TokenPair | null {
  const accessToken = getAccessToken();
  const refreshToken = getRefreshToken();
  const expiresAt = Number(read(EXPIRES_AT_KEY));

  // A partial write is not a session. Reject it rather than limping on half a pair.
  if (!accessToken || !refreshToken || !Number.isFinite(expiresAt)) return null;

  return { accessToken, refreshToken, expiresAt };
}

/**
 * Stores a freshly issued pair. `expiresIn` is seconds, as the backend sends it.
 *
 * Called on login, signup, the OAuth callback, and every refresh — rotation means
 * the refresh token changes each time, so this must never write only the access half.
 */
export function setTokens(tokens: {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    window.localStorage.setItem(
      EXPIRES_AT_KEY,
      String(Date.now() + tokens.expiresIn * 1000),
    );
    notifyTokenChange();
  } catch {
    // Non-fatal: the session just won't survive a refresh of the page.
  }
}

/**
 * Forgets the pair on this device.
 *
 * Local only — ending the session server-side is `POST /auth/logout`, which needs the
 * refresh token, so callers must send that *before* calling this. `useSignOut` does
 * both in the right order.
 */
export function clearTokens(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.localStorage.removeItem(EXPIRES_AT_KEY);
    notifyTokenChange();
  } catch {
    // Nothing useful to do.
  }
}

/** True when the access token is expired, or close enough that sending it would race. */
export function isAccessTokenExpired(): boolean {
  const expiresAt = Number(read(EXPIRES_AT_KEY));
  if (!Number.isFinite(expiresAt)) return true;
  return Date.now() >= expiresAt - EXPIRY_SKEW_MS;
}

/**
 * Whether this browser holds a session at all.
 *
 * Keyed on the *refresh* token, not the access token: an expired access token with a
 * live refresh token is a perfectly good session that just needs a round trip. Keying
 * this on the access token would log people out every fifteen minutes.
 */
export function isAuthenticated(): boolean {
  return getRefreshToken() !== null;
}

/** Subscribe to token changes, including from another tab. Returns an unsubscribe. */
export function onTokenChange(listener: () => void): () => void {
  if (!isBrowser()) return () => {};

  const onStorage = (event: StorageEvent) => {
    if (event.key === REFRESH_TOKEN_KEY || event.key === ACCESS_TOKEN_KEY) {
      listener();
    }
  };

  window.addEventListener(TOKEN_CHANGED_EVENT, listener);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(TOKEN_CHANGED_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
