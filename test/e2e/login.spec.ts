import { expect, test } from "@playwright/test";
import {
  FAKE_ACCESS_TOKEN,
  FAKE_REFRESH_TOKEN,
  expectSignedInAs,
  mockAuthFailure,
  mockAuthSuccess,
  mockOrgsLanding,
  mockUnreachableApi,
  seedSession,
  signIn,
  storedTokens,
} from "./support/auth";

test.describe("/login", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  test("renders the form and the Google alternative", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Sign in", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /continue with google/i })).toBeVisible();
  });

  test("does not offer password recovery, which the backend cannot do", async ({
    page,
  }) => {
    // Guards against someone adding the link out of habit. docs/auth.md lists
    // password reset under "Not built yet", so a link would go nowhere.
    await expect(page.getByRole("link", { name: /forgot/i })).toHaveCount(0);
  });

  test("validates before sending anything", async ({ page }) => {
    let requested = false;
    await page.route("**/api/v1/auth/login", (route) => {
      requested = true;
      return route.abort("failed");
    });

    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Email is required")).toBeVisible();
    await expect(page.getByText("Enter your password")).toBeVisible();
    expect(requested).toBe(false);
  });

  test("rejects a malformed email without a request", async ({ page }) => {
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("hunter2hunter2");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Enter a valid email address")).toBeVisible();
  });

  test("stores the whole token pair and moves on after a successful sign-in", async ({
    page,
  }) => {
    await mockAuthSuccess(page, "login");
    await mockOrgsLanding(page);

    await signIn(page, "alice@example.com", "correct-horse-battery");

    await page.waitForURL("**/orgs");

    // Both halves, or it isn't a session: an access token with no refresh token
    // dies silently at the 15-minute mark with no way to renew.
    const tokens = await storedTokens(page);
    expect(tokens.accessToken).toBe(FAKE_ACCESS_TOKEN);
    expect(tokens.refreshToken).toBe(FAKE_REFRESH_TOKEN);
    expect(tokens.expiresAt).toBeGreaterThan(Date.now());

    // The landing screen shows organizations, not the address - the account it
    // signed in as lives in the account menu.
    await expectSignedInAs(page, "alice@example.com");
  });

  test("shows a vague message on bad credentials and stays put", async ({ page }) => {
    await mockAuthFailure(page, "login", 401, "Invalid email or password");

    await signIn(page, "alice@example.com", "wrong-password");

    await expect(page.getByText("Incorrect email or password")).toBeVisible();

    // The global 401 handler must not fire here: a wrong password is an answer,
    // not an expired session, so no redirect and no token clearing.
    await expect(page).toHaveURL(/\/login$/);
    expect((await storedTokens(page)).refreshToken).toBeNull();
  });

  test("does not reveal whether the account exists", async ({ page }) => {
    await mockAuthFailure(page, "login", 401, "Invalid email or password");

    await signIn(page, "nobody@example.com", "whatever-password");

    await expect(page.getByText("Incorrect email or password")).toBeVisible();
    await expect(page.getByText(/no account|not found|unregistered/i)).toHaveCount(0);
  });

  test("distinguishes an unreachable API from a rejected sign-in", async ({ page }) => {
    await mockUnreachableApi(page);

    await signIn(page, "alice@example.com", "correct-horse-battery");

    await expect(page.getByText("Can't reach the server")).toBeVisible();
  });

  test("explains a rate limit rather than showing a generic failure", async ({
    page,
  }) => {
    await mockAuthFailure(page, "login", 429, "ThrottlerException: Too Many Requests");

    await signIn(page, "alice@example.com", "correct-horse-battery");

    await expect(page.getByText("Too many attempts")).toBeVisible();
  });

  test("surfaces a failed Google round trip on the screen that can retry it", async ({
    page,
  }) => {
    await page.goto("/login?error=google");

    await expect(page.getByText("That Google sign-in didn't complete")).toBeVisible();
  });

  test("ignores an unrecognised error parameter", async ({ page }) => {
    await page.goto("/login?error=<script>alert(1)</script>");

    await expect(page.getByRole("heading", { name: "Sign in", level: 1 })).toBeVisible();
    // Only the known flag renders a notice; anything else is dropped, so the
    // query string can't be used to put chosen text on a login page.
    await expect(page.getByText(/didn't complete/i)).toHaveCount(0);
    await expect(page.getByText("<script>")).toHaveCount(0);
  });
});

test.describe("/login when already signed in", () => {
  test("redirects to the org list instead of showing the form", async ({ page }) => {
    await page.goto("/login");
    await seedSession(page);

    await page.goto("/login");

    await page.waitForURL("**/orgs");
  });

  test("still redirects when only the access token has expired", async ({ page }) => {
    // The refresh token is what makes a session, not the access token - keying
    // "am I signed in?" on the short-lived half would bounce people to /login
    // every fifteen minutes.
    await page.goto("/login");
    await seedSession(page, { accessTokenAgeSeconds: 1_000 });

    await page.goto("/login");

    await page.waitForURL("**/orgs");
  });
});
