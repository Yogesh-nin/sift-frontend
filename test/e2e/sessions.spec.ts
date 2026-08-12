import { expect, test, type Page } from "@playwright/test";
import {
  FAKE_REFRESH_TOKEN,
  mockOrgsLanding,
  seedSession,
  signOutFromMenu,
  storedTokens,
} from "./support/auth";

const HOUR = 3_600_000;

function sessionFixture() {
  const now = Date.now();
  return [
    {
      id: "session-current",
      current: true,
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      ipAddress: "203.0.113.42",
      startedAt: new Date(now - 4 * HOUR).toISOString(),
      lastActiveAt: new Date(now - 2 * 60_000).toISOString(),
      expiresAt: new Date(now + 30 * 24 * HOUR).toISOString(),
    },
    {
      id: "session-phone",
      current: false,
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      ipAddress: "198.51.100.7",
      startedAt: new Date(now - 72 * HOUR).toISOString(),
      lastActiveAt: new Date(now - 26 * HOUR).toISOString(),
      expiresAt: new Date(now + 28 * 24 * HOUR).toISOString(),
    },
  ];
}

async function openSessions(page: Page) {
  await page.goto("/login");
  await seedSession(page);
  await page.route("**/api/v1/auth/sessions", (route) =>
    route.fulfill({ json: sessionFixture() }),
  );
  await page.goto("/settings/sessions");
}

test.describe("/settings/sessions", () => {
  test("names each device and marks the current one", async ({ page }) => {
    await openSessions(page);

    await expect(
      page.getByRole("heading", { name: /where you.re signed in/i, level: 1 }),
    ).toBeVisible();

    // The raw User-Agent is unreadable; the label is the point of the screen.
    await expect(page.getByText("Chrome on macOS")).toBeVisible();
    await expect(page.getByText("Safari on iPhone")).toBeVisible();

    // "This device" is text, not a colour — it has to survive being read aloud.
    await expect(page.getByText("This device")).toBeVisible();
  });

  test("offers no way to sign out the session you're using", async ({ page }) => {
    await openSessions(page);

    // Revoking the current session from here would log the user out through a
    // control that reads as being about another device. "Sign out" does that.
    await expect(page.getByRole("button", { name: /Sign out Chrome on macOS/ })).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("button", { name: /Sign out Safari on iPhone/ }),
    ).toBeVisible();
  });

  test("removes a revoked device from the list", async ({ page }) => {
    await page.goto("/login");
    await seedSession(page);

    // One handler that changes its answer, rather than a second `page.route` for
    // the same pattern — later registrations shadow earlier ones, so re-routing
    // would make the phone vanish before it was ever revoked.
    let revoked = false;
    await page.route("**/api/v1/auth/sessions", (route) =>
      route.fulfill({
        json: revoked
          ? sessionFixture().filter((s) => s.current)
          : sessionFixture(),
      }),
    );

    const request = page.waitForRequest(
      (r) => r.url().includes("/auth/sessions/session-phone") && r.method() === "DELETE",
    );
    await page.route("**/api/v1/auth/sessions/session-phone", (route) => {
      revoked = true;
      return route.fulfill({ status: 204, body: "" });
    });

    await page.goto("/settings/sessions");
    await page.getByRole("button", { name: /Sign out Safari on iPhone/ }).click();

    await request;
    await expect(page.getByText("Safari on iPhone")).toHaveCount(0);
    await expect(page.getByText("Chrome on macOS")).toBeVisible();
  });

  test("confirms before signing out everywhere, and can be cancelled", async ({
    page,
  }) => {
    await openSessions(page);

    let called = false;
    await page.route("**/api/v1/auth/logout-all", (route) => {
      called = true;
      return route.fulfill({ json: { revokedSessions: 2 } });
    });

    await page.getByRole("button", { name: "Sign out everywhere" }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await expect(dialog).toHaveCount(0);
    expect(called).toBe(false);
    await expect(page).toHaveURL(/\/settings\/sessions/);
  });

  test("signing out everywhere ends the local session too", async ({ page }) => {
    await openSessions(page);

    await page.route("**/api/v1/auth/logout-all", (route) =>
      route.fulfill({ json: { revokedSessions: 2 } }),
    );

    await page.getByRole("button", { name: "Sign out everywhere" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out everywhere" })
      .click();

    // The backend stamps a revocation instant that kills this device's access
    // token as well, so staying signed in here would be a lie.
    await page.waitForURL("**/login");
    expect((await storedTokens(page)).refreshToken).toBeNull();
  });

  test("keeps the user signed in when signing out everywhere fails", async ({
    page,
  }) => {
    await openSessions(page);

    await page.route("**/api/v1/auth/logout-all", (route) => route.abort("failed"));

    await page.getByRole("button", { name: "Sign out everywhere" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out everywhere" })
      .click();

    // This is the "my laptop was stolen" button. Reporting success on a request
    // that never arrived would be the worst possible failure mode.
    await expect(page.getByText(/couldn.t sign out everywhere/i)).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/sessions/);
    expect((await storedTokens(page)).refreshToken).toBe(FAKE_REFRESH_TOKEN);
  });
});

test.describe("signing out", () => {
  test("revokes the session server-side before forgetting it locally", async ({
    page,
  }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({
        json: {
          id: "user-1",
          email: "alice@example.com",
          name: "Alice",
          createdAt: "2026-01-01T00:00:00.000Z",
          emailVerified: true,
          memberships: [],
        },
      }),
    );

    const request = page.waitForRequest("**/api/v1/auth/logout");
    await page.route("**/api/v1/auth/logout", (route) =>
      route.fulfill({ status: 204, body: "" }),
    );

    await mockOrgsLanding(page, { orgs: [] });
    await page.goto("/orgs");
    await signOutFromMenu(page);

    // Clearing first would strand a live session on the server with nothing left
    // to kill it with.
    expect(JSON.parse((await request).postData() ?? "{}")).toEqual({
      refreshToken: FAKE_REFRESH_TOKEN,
    });

    await page.waitForURL("**/login");
    expect((await storedTokens(page)).refreshToken).toBeNull();
  });

  test("signs out locally even when the request fails", async ({ page }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({
        json: {
          id: "user-1",
          email: "alice@example.com",
          name: "Alice",
          createdAt: "2026-01-01T00:00:00.000Z",
          emailVerified: true,
          memberships: [],
        },
      }),
    );
    await page.route("**/api/v1/auth/logout", (route) => route.abort("failed"));

    await mockOrgsLanding(page, { orgs: [] });
    await page.goto("/orgs");
    await signOutFromMenu(page);

    // Refusing to sign out would trap someone offline in a session they asked to
    // leave — and the token they keep is one they already had.
    await page.waitForURL("**/login");
    expect((await storedTokens(page)).refreshToken).toBeNull();
  });
});
