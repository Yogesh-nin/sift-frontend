import { api, apiUrl } from "@/lib/api-client";
import type {
  AuthResponse,
  LogoutAllResponse,
  Session,
} from "@/lib/api-types";
import type { LoginValues, SignupPayload } from "@/lib/validation/auth";

/**
 * The auth endpoints, as plain functions.
 *
 * No React, no token storage, no navigation — those are the caller's job (see
 * `lib/hooks/`). Keeping this layer free of side effects is what lets the same
 * function be called from a mutation, a test, or a server action later.
 *
 * `POST /auth/refresh` is deliberately absent: refreshing is not something a screen
 * ever decides to do, so it lives inside `lib/api-client.ts` where it can be made
 * single-flight. Calling it from here would let two callers race rotation.
 */

/** POST /auth/login — 401 on bad credentials, 429 past 5 attempts a minute. */
export function login(values: LoginValues): Promise<AuthResponse> {
  return api.post<AuthResponse>("/auth/login", values, { auth: false });
}

/**
 * POST /auth/signup — identity only.
 *
 * There is no `orgName`: the backend creates an organization named after the user
 * and exposes `PATCH /orgs/:orgId` to rename it. Sending one is a 400, because
 * `ValidationPipe` runs with `forbidNonWhitelisted`. `invitationToken` is the only
 * optional field, and it switches the account from founding an org to joining one.
 */
export function signup(payload: SignupPayload): Promise<AuthResponse> {
  return api.post<AuthResponse>("/auth/signup", payload, { auth: false });
}

/**
 * POST /auth/logout — ends the session this refresh token belongs to.
 *
 * Public, and always answers 204 whether or not the token existed: an endpoint that
 * answered differently would be a way to test whether a token is real. It has to
 * work after the access token has expired, which is exactly when someone closes a
 * tab and comes back later — hence no bearer token, and `skipRefresh` so a dead
 * access token doesn't trigger a pointless rotation on the way out.
 */
export function logout(refreshToken: string): Promise<void> {
  return api.post<void>(
    "/auth/logout",
    { refreshToken },
    { auth: false, skipRefresh: true },
  );
}

/**
 * POST /auth/logout-all — ends every session on the account, immediately.
 *
 * Unlike ending one session, this reaches access tokens already in the wild: it
 * stamps a revocation instant and `JwtStrategy` refuses anything issued before it.
 * That includes the token that made this call, so the caller is logged out too.
 */
export function logoutAll(): Promise<LogoutAllResponse> {
  return api.post<LogoutAllResponse>("/auth/logout-all");
}

/** GET /auth/sessions — one entry per logged-in device, with `current` on this one. */
export function listSessions(): Promise<Session[]> {
  return api.get<Session[]>("/auth/sessions");
}

/**
 * DELETE /auth/sessions/:sessionId — "log out that device".
 *
 * `sessionId` is the token *family* id from `listSessions`, not a token. A session
 * belonging to another account answers 404, identically to one that never existed.
 */
export function revokeSession(sessionId: string): Promise<void> {
  return api.delete<void>(`/auth/sessions/${sessionId}`);
}

/**
 * Where the browser must *navigate* to start Google OAuth.
 *
 * Not a fetch: the endpoint 302s to Google, and following that from XHR would hit
 * Google's own CORS policy and fail. The backend holds the client secret and does
 * the whole exchange, then redirects back to `/auth/callback` with the token triple
 * in the URL fragment.
 */
export function googleAuthUrl(): string {
  return apiUrl("/auth/google");
}
