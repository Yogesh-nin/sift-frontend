/**
 * Typed fetch wrapper around the Sift backend.
 *
 * Three rules this file exists to enforce:
 *
 * 1. Every org-scoped call names its org in the path (`/orgs/:orgId/...`). The
 *    token carries no org context, so there is no implicit "current org" here
 *    and never should be — the backend re-verifies membership per request.
 * 2. Every failure becomes an `ApiError` carrying the HTTP status, so callers
 *    (and the global React Query error handler) can act on 401/403 without
 *    parsing messages.
 * 3. Keeping the access token fresh is this layer's job, not any screen's. See
 *    "Refreshing" below — it is the subtlest thing in this file.
 */

import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getTokens,
  isAccessTokenExpired,
  setTokens,
  type TokenPair,
} from "./auth";
import type { AuthResponse, ErrorResponse } from "./api-types";

const DEFAULT_BASE_URL = "http://localhost:3000/api/v1";

/**
 * Read at call time rather than module load so tests can point it elsewhere.
 * NEXT_PUBLIC_* is inlined at build time, hence the literal property access —
 * `process.env[key]` would not be substituted.
 */
function baseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_BASE_URL;
}

/** An error response from the backend, or a transport failure (status 0). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: ErrorResponse | unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Not logged in, or the token expired and could not be refreshed. */
  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  /** Logged in, but not a member of this org — or the role isn't enough. */
  get isForbidden(): boolean {
    return this.status === 403;
  }

  /** The request never reached the backend (offline, DNS, or CORS). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

/** The backend's error shape is `{ statusCode, message, error }`, where message may be an array. */
function messageFrom(body: unknown, fallback: string): string {
  if (typeof body !== "object" || body === null) return fallback;
  const { message } = body as Partial<ErrorResponse>;
  if (Array.isArray(message)) return message.join(", ");
  if (typeof message === "string" && message.length > 0) return message;
  return fallback;
}

export interface RequestOptions extends Omit<RequestInit, "body" | "method"> {
  /** Serialized as JSON. Omit for GET/DELETE. */
  body?: unknown;
  /** Send the bearer token if one is stored. Default true. */
  auth?: boolean;
  /**
   * Internal. Set on `/auth/refresh` and `/auth/logout` so they never try to
   * refresh on their own behalf — that would recurse.
   */
  skipRefresh?: boolean;
}

/* ------------------------------------------------------------------ *
 * Refreshing
 * ------------------------------------------------------------------ *
 *
 * The access token lasts 15 minutes and the refresh token **rotates**: each use
 * consumes it and returns a successor. Presenting a spent one is read by the
 * backend as theft and revokes the entire session (docs/auth.md, "Rotation and
 * reuse detection").
 *
 * That makes a concurrent refresh actively dangerous rather than merely wasteful.
 * Two requests hitting 401 together, or two open tabs waking at once, would each
 * present the same token — the second is a "reuse", and the user is logged out of
 * a session that was never compromised. Two guards prevent it:
 *
 *   in-page   one shared in-flight promise, so parallel calls await one refresh
 *   cross-tab a Web Lock, so only one tab refreshes at a time
 *
 * Neither is enough alone, and even holding both, the winner may have already done
 * the work — so the lock holder re-checks whether the token it was unhappy with is
 * still the current one before spending it.
 */

const REFRESH_LOCK = "sift.token-refresh";

let inFlightRefresh: Promise<TokenPair | null> | null = null;

/** Runs `fn` under a cross-tab lock where the browser has one. */
function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    // `LockGrantedCallback<T>` is typed `(lock) => T`, so an async callback makes
    // T infer as `Promise<T>` and the result as `Promise<Promise<T>>`. The runtime
    // awaits it — the lib type is just imprecise — and `.then` flattens it back
    // without needing a cast to say so.
    return navigator.locks.request(REFRESH_LOCK, fn).then((value) => value);
  }
  // No Web Locks (older Safari): the in-page guard still holds, so this degrades
  // to "one refresh per tab" rather than to no protection at all.
  return fn();
}

/** POST /auth/refresh. Assumes the caller holds the lock. */
async function rotate(): Promise<TokenPair | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const response = await request<AuthResponse>("POST", "/auth/refresh", {
      body: { refreshToken },
      auth: false,
      skipRefresh: true,
    });
    setTokens(response);
    return getTokens();
  } catch (error) {
    // A 401 means the session is genuinely over — unknown, expired, spent, or
    // revoked, which the backend deliberately does not distinguish. Drop the pair
    // so the app stops presenting a dead credential.
    if (error instanceof ApiError && error.isUnauthorized) {
      clearTokens();
      return null;
    }
    // Anything else (offline, a 500, a blocked preflight) says nothing about
    // whether the session is valid. Keep the tokens and let the caller surface it;
    // clearing here would log people out every time the network hiccuped.
    throw error;
  }
}

/**
 * Ensures the stored access token is not the one the caller is unhappy with.
 *
 * `staleAccessToken` is what the caller last used — either about to expire, or just
 * rejected with a 401. If storage has moved on, another tab or request already
 * refreshed and the caller should simply use what's there.
 */
function ensureFreshTokens(
  staleAccessToken: string | null,
): Promise<TokenPair | null> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = withRefreshLock(async () => {
    if (getAccessToken() !== staleAccessToken) return getTokens();
    return rotate();
  }).finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

async function request<T>(
  method: string,
  path: string,
  { body, auth = true, skipRefresh = false, headers, ...init }: RequestOptions = {},
): Promise<T> {
  let accessToken: string | null = null;

  if (auth) {
    accessToken = getAccessToken();

    // Proactive: the token is expired (or within the skew window), so refresh
    // before spending a round trip on a request that would only 401.
    if (accessToken && !skipRefresh && isAccessTokenExpired()) {
      const refreshed = await ensureFreshTokens(accessToken);

      // The session is over and we know it. Fail here rather than sending the
      // request unauthenticated: an anonymous call to a public route would
      // *succeed*, hiding the fact that the user has been logged out. Raising a
      // 401 is also what routes them to /login, via the handler in providers.tsx.
      if (!refreshed) {
        throw new ApiError(401, "Your session has ended. Please sign in again.");
      }

      accessToken = refreshed.accessToken;
    }
  }

  const response = await send(method, path, { body, headers, init, accessToken });

  // Reactive: the server rejected a token we believed was live — clock skew, a
  // `logout-all` from another device, or a restart. One retry, never a loop:
  // `skipRefresh` is set on the retry so a second 401 propagates.
  if (response.status === 401 && auth && !skipRefresh && accessToken) {
    const refreshed = await ensureFreshTokens(accessToken);

    if (refreshed) {
      const retried = await send(method, path, {
        body,
        headers,
        init,
        accessToken: refreshed.accessToken,
      });
      return unwrap<T>(retried);
    }
  }

  return unwrap<T>(response);
}

/** One attempt. Split out so the retry path can't drift from the first try. */
async function send(
  method: string,
  path: string,
  {
    body,
    headers,
    init,
    accessToken,
  }: {
    body: unknown;
    headers: HeadersInit | undefined;
    init: Omit<RequestInit, "body" | "method" | "headers">;
    accessToken: string | null;
  },
): Promise<Response> {
  const requestHeaders = new Headers(headers);

  if (body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (accessToken) {
    requestHeaders.set("Authorization", `Bearer ${accessToken}`);
  }

  try {
    return await fetch(`${baseUrl()}${path}`, {
      ...init,
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (cause) {
    // fetch only rejects on transport failure. A blocked CORS preflight lands
    // here too, and looks identical to being offline from JS.
    throw new ApiError(
      0,
      "Could not reach the server. Check that the backend is running and that CORS allows this origin.",
      cause,
    );
  }
}

async function unwrap<T>(response: Response): Promise<T> {
  // 204 and other empty bodies would blow up response.json().
  const raw = await response.text();
  const parsed: unknown = raw.length > 0 ? safeJsonParse(raw) : undefined;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      messageFrom(parsed, `Request failed with status ${response.status}`),
      parsed,
    );
  }

  return parsed as T;
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    // A non-JSON body (an HTML error page from a proxy, say) is still useful
    // context in an ApiError, so keep it rather than throwing here.
    return raw;
  }
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PATCH", path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>("DELETE", path, options),
};

/**
 * Absolute URL for a backend route — for links the browser must navigate to
 * rather than fetch, i.e. the Google OAuth handoff (`/auth/google`), which ends
 * in a redirect to Google and can't be an XHR.
 */
export function apiUrl(path: string): string {
  return `${baseUrl()}${path}`;
}
