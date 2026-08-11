import { expect, test, type Page } from "@playwright/test";
import {
  FAKE_REFRESH_TOKEN,
  mockAuthFailure,
  mockAuthSuccess,
  storedTokens,
} from "./support/auth";

const INVITE_TOKEN = "ecd735f750f80ce51683cd53f720a4d20b081d05227f3c528ca3d0233ff12883";

async function fillAccountFields(page: Page) {
  await page.getByLabel("Your name").fill("Alice");
  await page.getByLabel("Work email").fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery");
}

test.describe("/signup — founding an organization", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/signup");
  });

  test("collects identity only — no organization name", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Create your account", level: 1 }),
    ).toBeVisible();

    // The backend runs ValidationPipe with `forbidNonWhitelisted`, so an
    // organization-name field here would make every signup a 400.
    await expect(page.getByLabel("Organization name")).toHaveCount(0);
    await expect(page.getByLabel(/workspace name/i)).toHaveCount(0);
  });

  test("enforces the password minimum before sending", async ({ page }) => {
    let requested = false;
    await page.route("**/api/v1/auth/signup", (route) => {
      requested = true;
      return route.abort("failed");
    });

    await page.getByLabel("Your name").fill("Alice");
    await page.getByLabel("Work email").fill("alice@example.com");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Use at least 8 characters")).toBeVisible();
    expect(requested).toBe(false);
  });

  test("sends exactly the fields the backend accepts", async ({ page }) => {
    await mockAuthSuccess(page, "signup");
    await page.route("**/api/v1/orgs/**", (route) => route.fulfill({ json: {} }));

    const request = page.waitForRequest("**/api/v1/auth/signup");
    await fillAccountFields(page);
    await page.getByRole("button", { name: "Create account" }).click();

    const body = JSON.parse((await request).postData() ?? "{}");
    expect(Object.keys(body).sort()).toEqual(["email", "name", "password"]);

    await page.waitForURL("**/welcome");
    expect((await storedTokens(page)).refreshToken).toBe(FAKE_REFRESH_TOKEN);
  });

  test("lands a founder on the workspace-naming step", async ({ page }) => {
    await mockAuthSuccess(page, "signup");

    await fillAccountFields(page);
    await page.getByRole("button", { name: "Create account" }).click();

    // The server named the org after them; this is where it gets a real name.
    await page.waitForURL("**/welcome");
    await expect(
      page.getByRole("heading", { name: "Name your workspace", level: 1 }),
    ).toBeVisible();
    await expect(page.getByLabel("Workspace name")).toHaveValue(
      "Alice's Organization",
    );
  });

  test("reports an email that is already registered", async ({ page }) => {
    await mockAuthFailure(
      page,
      "signup",
      409,
      "An account with this email already exists",
    );

    await fillAccountFields(page);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(
      page.getByText("An account with this email already exists"),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/signup/);
  });
});

test.describe("/signup?invitation= — joining one", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/signup?invitation=${INVITE_TOKEN}`);
  });

  test("switches to the join flow", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Accept your invitation", level: 1 }),
    ).toBeVisible();
    // Regex, not a literal: the copy uses a typographic apostrophe (’), and a
    // straight one in the test would silently never match.
    await expect(page.getByText(/joining an existing organization/)).toBeVisible();
  });

  test("hides Google sign-in, which cannot carry an invitation", async ({ page }) => {
    // OAuth signup founds its own org and leaves the invitation pending. The
    // backend has a recovery path for that now, but this frontend has no screen
    // for it yet — so the button would still strand the user.
    await expect(page.getByRole("link", { name: /continue with google/i })).toHaveCount(
      0,
    );
  });

  test("sends the invitation token", async ({ page }) => {
    await mockAuthSuccess(page, "signup");

    const request = page.waitForRequest("**/api/v1/auth/signup");
    await fillAccountFields(page);
    await page.getByRole("button", { name: "Join the organization" }).click();

    const body = JSON.parse((await request).postData() ?? "{}");
    expect(body.invitationToken).toBe(INVITE_TOKEN);
    expect(body).not.toHaveProperty("orgName");
  });

  test("skips the naming step — the org already has a name", async ({ page }) => {
    await mockAuthSuccess(page, "signup");

    await fillAccountFields(page);
    await page.getByRole("button", { name: "Join the organization" }).click();

    // Renaming someone else's organization is not this user's to do.
    await page.waitForURL("**/orgs");
  });

  test("explains a 403 as an email mismatch, without redirecting", async ({ page }) => {
    await mockAuthFailure(
      page,
      "signup",
      403,
      "This invitation was issued to a different email address",
    );

    await fillAccountFields(page);
    await page.getByRole("button", { name: "Join the organization" }).click();

    await expect(
      page.getByText("This invitation is for a different email"),
    ).toBeVisible();
    // The global 403 handler sends users to /orgs. It must not fire here — the
    // user has no session and no org to be sent to.
    await expect(page).toHaveURL(/\/signup/);
  });

  test("explains an unknown token", async ({ page }) => {
    await mockAuthFailure(page, "signup", 404, "Invitation not found");

    await fillAccountFields(page);
    await page.getByRole("button", { name: "Join the organization" }).click();

    await expect(page.getByText("Invitation not found")).toBeVisible();
  });

  test("treats a repeated invitation parameter as absent", async ({ page }) => {
    await page.goto(`/signup?invitation=${INVITE_TOKEN}&invitation=other`);

    // Ambiguous input for a single-use credential — fall back to the safe path
    // rather than guessing which one was meant.
    await expect(
      page.getByRole("heading", { name: "Create your account", level: 1 }),
    ).toBeVisible();
  });
});
