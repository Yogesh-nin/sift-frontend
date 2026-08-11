import type { Page, Route } from "@playwright/test";

/**
 * Helpers for the auth specs.
 *
 * These are UI-level tests: the backend repo already proves the API contract, so
 * mocking here keeps the suite runnable with nothing else started, and lets us
 * exercise responses that are awkward to provoke for real (429, a dead socket, an
 * expired access token). One real-backend happy path is a separate concern — see
 * CLAUDE.md's testing conventions.
 */

/** Matches the API base URL from `.env.local`/the default, on any host. */
const AUTH_ROUTE = "**/api/v1/auth/**";

export const FAKE_ACCESS_TOKEN = "fake.access.token";
export const FAKE_REFRESH_TOKEN = "fake-refresh-token";
export const ACCESS_TOKEN_TTL_SECONDS = 900;

/** Mirrors the keys `lib/auth.ts` writes. Duplicated on purpose: a test that
 *  imports them would still pass if both sides were renamed to something wrong. */
const STORAGE = {
  access: "sift.accessToken",
  refresh: "sift.refreshToken",
  expiresAt: "sift.expiresAt",
} as const;

export const CURRENT_USER = {
  id: "user-1",
  email: "alice@example.com",
  name: "Alice",
  createdAt: "2026-01-01T00:00:00.000Z",
  memberships: [
    { role: "OWNER", org: { id: "org-1", name: "Alice's Organization" } },
  ],
};

export function authResponse(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    accessToken: FAKE_ACCESS_TOKEN,
    refreshToken: FAKE_REFRESH_TOKEN,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    user: {
      id: CURRENT_USER.id,
      email: CURRENT_USER.email,
      name: CURRENT_USER.name,
      googleId: null,
      createdAt: CURRENT_USER.createdAt,
      updatedAt: CURRENT_USER.createdAt,
    },
    ...overrides,
  };
}

/** `GET /auth/me`, so the post-login landing pages have something to render. */
export async function mockCurrentUser(page: Page) {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: CURRENT_USER }),
  );
}

/** A successful signup or login, plus the follow-up calls those screens make. */
export async function mockAuthSuccess(page: Page, endpoint: "login" | "signup") {
  await mockCurrentUser(page);
  await page.route(`**/api/v1/auth/${endpoint}`, (route) =>
    route.fulfill({
      status: endpoint === "login" ? 200 : 201,
      json: authResponse(),
    }),
  );
}

/** A rejection, in the backend's `{ statusCode, message, error }` shape. */
export async function mockAuthFailure(
  page: Page,
  endpoint: string,
  status: number,
  message: string,
) {
  await page.route(`**/api/v1/auth/${endpoint}`, (route) =>
    route.fulfill({
      status,
      json: { statusCode: status, message, error: "Error" },
    }),
  );
}

/**
 * Kills the connection outright — what a blocked CORS preflight or a stopped
 * backend looks like from JS, which is `ApiError` status 0.
 */
export async function mockUnreachableApi(page: Page) {
  await page.route(AUTH_ROUTE, (route: Route) => route.abort("failed"));
}

/** The stored pair, read through the same keys `lib/auth.ts` writes. */
export function storedTokens(page: Page) {
  return page.evaluate((keys) => {
    const expiresAt = window.localStorage.getItem(keys.expiresAt);
    return {
      accessToken: window.localStorage.getItem(keys.access),
      refreshToken: window.localStorage.getItem(keys.refresh),
      expiresAt: expiresAt === null ? null : Number(expiresAt),
    };
  }, STORAGE);
}

/**
 * Puts a session in localStorage without going through the UI.
 *
 * `accessTokenAgeSeconds` ages the access token: pass something past the TTL to
 * land on a session whose access token is expired but whose refresh token is
 * live — the state that should trigger a silent refresh rather than a logout.
 */
export async function seedSession(
  page: Page,
  { accessTokenAgeSeconds = 0 }: { accessTokenAgeSeconds?: number } = {},
) {
  await page.evaluate(
    ({ keys, access, refresh, ttl, age }) => {
      window.localStorage.setItem(keys.access, access);
      window.localStorage.setItem(keys.refresh, refresh);
      window.localStorage.setItem(
        keys.expiresAt,
        String(Date.now() + (ttl - age) * 1000),
      );
    },
    {
      keys: STORAGE,
      access: FAKE_ACCESS_TOKEN,
      refresh: FAKE_REFRESH_TOKEN,
      ttl: ACCESS_TOKEN_TTL_SECONDS,
      age: accessTokenAgeSeconds,
    },
  );
}

export async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
