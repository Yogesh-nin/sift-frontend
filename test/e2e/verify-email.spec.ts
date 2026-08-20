import { expect, test } from "@playwright/test";
import {
  CURRENT_USER,
  mockOrgsLanding,
  seedSession,
} from "./support/auth";

/**
 * Confirming an email address.
 *
 * The address matters beyond tidiness: `GET /orgs/invitations/mine` and accepting
 * an invitation by id are both 403 until it is proven, because with no token to
 * present the email match is the *only* thing authorizing the join. So the
 * screens below are what stands between an invited colleague and an invitation
 * they cannot otherwise find.
 */

const TOKEN = "b".repeat(43);

test.describe("/auth/verify-email", () => {
  test("posts the token from the URL exactly once", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/v1/auth/verify-email", (route) => {
      calls += 1;
      return route.fulfill({
        json: { email: CURRENT_USER.email, emailVerified: true },
      });
    });

    await page.goto(`/auth/verify-email?token=${TOKEN}`);

    await expect(
      page.getByRole("heading", { name: "Email confirmed", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(CURRENT_USER.email)).toBeVisible();

    // The token is single-use. A second POST would be answered 400 and would
    // show "that link didn't work" to someone who had just succeeded - which is
    // exactly what React's development double-invoke would cause without the
    // ref guard in `useVerifyEmail`.
    expect(calls).toBe(1);
  });

  test("sends the token in the body, never the query string", async ({ page }) => {
    const request = page.waitForRequest("**/api/v1/auth/verify-email");
    await page.route("**/api/v1/auth/verify-email", (route) =>
      route.fulfill({ json: { email: CURRENT_USER.email, emailVerified: true } }),
    );

    await page.goto(`/auth/verify-email?token=${TOKEN}`);

    const sent = await request;
    expect(JSON.parse(sent.postData() ?? "{}")).toEqual({ token: TOKEN });
    expect(sent.url()).not.toContain(TOKEN);
    // Public route: the token in the body *is* the credential, and whoever
    // clicked may hold no session in this browser at all.
    expect(sent.headers()["authorization"]).toBeUndefined();
  });

  test("gives one answer for an expired, used, or unknown token", async ({
    page,
  }) => {
    await page.route("**/api/v1/auth/verify-email", (route) =>
      route.fulfill({
        status: 400,
        json: {
          statusCode: 400,
          message: "Invalid or expired verification token",
          error: "Bad Request",
        },
      }),
    );

    await page.goto(`/auth/verify-email?token=${TOKEN}`);

    // The backend refuses to distinguish the three cases, so the UI must not
    // pretend to either - one message, naming the remedy.
    await expect(page.getByText("That link didn't work")).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  });

  test("says there is nothing to do when the link carried no token", async ({
    page,
  }) => {
    let called = false;
    await page.route("**/api/v1/auth/verify-email", (route) => {
      called = true;
      return route.fulfill({ status: 400, json: {} });
    });

    await page.goto("/auth/verify-email");

    await expect(
      page.getByRole("heading", { name: "Nothing to confirm here", level: 1 }),
    ).toBeVisible();
    expect(called).toBe(false);
  });

  test("treats a repeated token parameter as absent", async ({ page }) => {
    await page.goto(`/auth/verify-email?token=${TOKEN}&token=other`);

    // Ambiguous input for a single-use credential: picking one would be a guess.
    await expect(
      page.getByRole("heading", { name: "Nothing to confirm here", level: 1 }),
    ).toBeVisible();
  });
});

test.describe("the confirm-your-email banner", () => {
  const unverified = { ...CURRENT_USER, emailVerified: false };

  test("appears for an unverified account and explains the invitation block", async ({
    page,
  }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: unverified }),
    );
    await mockOrgsLanding(page);

    await page.goto("/orgs");

    await expect(
      page.getByRole("region", { name: "Email confirmation" }),
    ).toBeVisible();
    // `/orgs/invitations/mine` is never called for an unverified user, so the
    // screen has to say why the section is missing rather than showing nothing.
    await expect(
      page.getByText(/invitations are hidden until you confirm your email/i),
    ).toBeVisible();
  });

  test("stays hidden once the address is confirmed", async ({ page }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: CURRENT_USER }),
    );
    await mockOrgsLanding(page);

    await page.goto("/orgs");
    await expect(page.getByRole("heading", { name: "Organizations" })).toBeVisible();

    await expect(
      page.getByRole("region", { name: "Email confirmation" }),
    ).toHaveCount(0);
  });

  test("resends a link and then refuses to send another straight away", async ({
    page,
  }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: unverified }),
    );
    await mockOrgsLanding(page);

    let calls = 0;
    await page.route("**/api/v1/auth/verify-email/resend", (route) => {
      calls += 1;
      return route.fulfill({ status: 202, body: "" });
    });

    await page.goto("/orgs");
    await page.getByRole("button", { name: "Resend link" }).click();

    await expect(page.getByText(/link sent/i)).toBeVisible();
    expect(calls).toBe(1);

    // The backend enforces a 60-second cooldown of its own; mirroring it here
    // keeps an ordinary second click from earning a 400.
    await expect(page.getByRole("button", { name: /Resend in \d+s/ })).toBeDisabled();
  });

  test("does not send the user to /login when a resend is refused", async ({
    page,
  }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: unverified }),
    );
    await mockOrgsLanding(page);
    await page.route("**/api/v1/auth/verify-email/resend", (route) =>
      route.fulfill({
        status: 400,
        json: {
          statusCode: 400,
          message: "A verification email was sent recently",
          error: "Bad Request",
        },
      }),
    );

    await page.goto("/orgs");
    await page.getByRole("button", { name: "Resend link" }).click();

    await expect(page.getByText(/a link was just sent/i)).toBeVisible();
    await expect(page).toHaveURL(/\/orgs/);
  });
});
