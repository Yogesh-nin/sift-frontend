import { expect, test } from "@playwright/test";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  authResponse,
  CURRENT_USER,
  FAKE_ACCESS_TOKEN,
  FAKE_REFRESH_TOKEN,
  expectSignedInAs,
  mockCurrentUser,
  mockOrgsLanding,
  seedSession,
  storedTokens,
} from "./support/auth";

/**
 * The refresh cycle, which is the part of the auth model a user never sees and
 * therefore the part most likely to break unnoticed.
 *
 * Refresh tokens **rotate**: each use kills the presented one. Getting this wrong
 * doesn't produce an error message, it produces a user who is mysteriously logged
 * out - the backend reads a replayed token as theft and revokes the session
 * (docs/auth.md, "Rotation and reuse detection"). Hence the emphasis below on
 * *how many* refresh calls happen, not just whether one does.
 */

const ROTATED_ACCESS = "rotated.access.token";
const ROTATED_REFRESH = "rotated-refresh-token";

test("refreshes before sending a request when the access token has expired", async ({
  page,
}) => {
  await page.goto("/login");
  await seedSession(page, { accessTokenAgeSeconds: ACCESS_TOKEN_TTL_SECONDS + 60 });

  let refreshCalls = 0;
  await page.route("**/api/v1/auth/refresh", async (route) => {
    refreshCalls += 1;
    await route.fulfill({
      json: authResponse({
        accessToken: ROTATED_ACCESS,
        refreshToken: ROTATED_REFRESH,
      }),
    });
  });

  // Only honours the *new* access token, so the assertion below proves the
  // refresh happened before the request rather than after a rejection.
  await page.route("**/api/v1/auth/me", (route) => {
    const authorization = route.request().headers()["authorization"];
    return authorization === `Bearer ${ROTATED_ACCESS}`
      ? route.fulfill({ json: CURRENT_USER })
      : route.fulfill({
          status: 401,
          json: { statusCode: 401, message: "Unauthorized", error: "Unauthorized" },
        });
  });

  await mockOrgsLanding(page);
  await page.goto("/orgs");

  // Read from the account menu, which renders `/auth/me` - the only call in this
  // test gated on the rotated token.
  await expectSignedInAs(page, "alice@example.com");
  expect(refreshCalls).toBe(1);

  // The rotated pair must be stored - keeping the old refresh token would replay
  // a spent one on the next cycle and end the session.
  const tokens = await storedTokens(page);
  expect(tokens.accessToken).toBe(ROTATED_ACCESS);
  expect(tokens.refreshToken).toBe(ROTATED_REFRESH);
});

test("refreshes once and retries after an unexpected 401", async ({ page }) => {
  await page.goto("/login");
  // Not expired as far as this browser knows - the server disagrees, which is
  // what clock skew or a restart looks like.
  await seedSession(page);

  let refreshCalls = 0;
  await page.route("**/api/v1/auth/refresh", async (route) => {
    refreshCalls += 1;
    await route.fulfill({
      json: authResponse({
        accessToken: ROTATED_ACCESS,
        refreshToken: ROTATED_REFRESH,
      }),
    });
  });

  let meCalls = 0;
  await page.route("**/api/v1/auth/me", (route) => {
    meCalls += 1;
    return route.request().headers()["authorization"] === `Bearer ${ROTATED_ACCESS}`
      ? route.fulfill({ json: CURRENT_USER })
      : route.fulfill({
          status: 401,
          json: { statusCode: 401, message: "Unauthorized", error: "Unauthorized" },
        });
  });

  await mockOrgsLanding(page);
  await page.goto("/orgs");

  await expectSignedInAs(page, "alice@example.com");
  expect(refreshCalls).toBe(1);
  expect(meCalls).toBe(2); // the rejected attempt, then the retry
});

test("sends the user to /login when the refresh token is dead", async ({ page }) => {
  await page.goto("/login");
  await seedSession(page, { accessTokenAgeSeconds: ACCESS_TOKEN_TTL_SECONDS + 60 });

  // What a revoked, expired, or already-spent refresh token answers - the
  // backend deliberately does not distinguish them.
  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({
      status: 401,
      json: {
        statusCode: 401,
        message: "Invalid or expired refresh token",
        error: "Unauthorized",
      },
    }),
  );
  await mockCurrentUser(page);

  await page.goto("/orgs");

  await page.waitForURL("**/login");

  // Both halves gone. A leftover refresh token would be retried forever.
  const tokens = await storedTokens(page);
  expect(tokens.accessToken).toBeNull();
  expect(tokens.refreshToken).toBeNull();
});

test("keeps the session when a refresh fails on the network", async ({ page }) => {
  await page.goto("/login");
  await seedSession(page, { accessTokenAgeSeconds: ACCESS_TOKEN_TTL_SECONDS + 60 });

  await page.route("**/api/v1/auth/refresh", (route) => route.abort("failed"));
  await mockCurrentUser(page);

  await page.goto("/orgs");

  // A dead socket says nothing about whether the session is valid. Clearing here
  // would sign people out every time a train went through a tunnel.
  // Exact, because the alert repeats the phrase in its title and its detail.
  await expect(
    page.getByText("Couldn't load your organizations", { exact: true }),
  ).toBeVisible();
  expect((await storedTokens(page)).refreshToken).toBe(FAKE_REFRESH_TOKEN);
});

test("makes one refresh call even when several requests need it at once", async ({
  page,
}) => {
  await page.goto("/login");
  await seedSession(page, { accessTokenAgeSeconds: ACCESS_TOKEN_TTL_SECONDS + 60 });

  let refreshCalls = 0;
  await page.route("**/api/v1/auth/refresh", async (route) => {
    refreshCalls += 1;
    // Slow enough that a second caller would overlap without the single-flight
    // guard - and a second call would be a replay of a spent token.
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({
      json: authResponse({
        accessToken: ROTATED_ACCESS,
        refreshToken: ROTATED_REFRESH,
      }),
    });
  });
  await mockCurrentUser(page);
  await mockOrgsLanding(page);
  await page.route("**/api/v1/auth/sessions", (route) => route.fulfill({ json: [] }));

  await page.goto("/orgs");
  await expectSignedInAs(page, "alice@example.com");

  expect(refreshCalls).toBe(1);
});

test("does not present a bearer token to the refresh endpoint", async ({ page }) => {
  await page.goto("/login");
  await seedSession(page, { accessTokenAgeSeconds: ACCESS_TOKEN_TTL_SECONDS + 60 });

  const request = page.waitForRequest("**/api/v1/auth/refresh");
  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({ json: authResponse() }),
  );
  await mockCurrentUser(page);
  await mockOrgsLanding(page);

  await page.goto("/orgs");

  // The endpoint is public and the refresh token in the body *is* the credential.
  // Attaching the expired access token would also risk recursing into a refresh.
  const headers = (await request).headers();
  expect(headers["authorization"]).toBeUndefined();
  expect(JSON.parse((await request).postData() ?? "{}")).toEqual({
    refreshToken: FAKE_REFRESH_TOKEN,
  });
  expect(FAKE_ACCESS_TOKEN).toBeTruthy();
});
