import { expect, test } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import { INVITATION_TOKEN, OTHER_ORG } from "./support/orgs";

/**
 * `/invite/[token]` — the single URL an invitation is ever handed out as.
 *
 * One link has to serve two arrivals the sender can't tell apart: someone who
 * already has an account, and someone who doesn't. These specs pin both halves,
 * plus the case that actually happens in practice — signed in as the wrong
 * address.
 */

const INVITE_URL = `/invite/${INVITATION_TOKEN}`;

test.describe("arriving signed out", () => {
  test("offers both routes in, and carries the token through each", async ({
    page,
  }) => {
    await page.goto(INVITE_URL);

    await expect(
      page.getByRole("heading", { name: /you.ve been invited/i, level: 1 }),
    ).toBeVisible();

    // Signing up with the token joins the inviting org directly; signing in has
    // to come back here to finish, hence `next`.
    await expect(
      page.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", `/signup?invitation=${INVITATION_TOKEN}`);
    await expect(
      page.getByRole("link", { name: "I already have an account" }),
    ).toHaveAttribute("href", `/login?next=${encodeURIComponent(INVITE_URL)}`);
  });

  test("returns to the invitation after signing in", async ({ page }) => {
    await page.goto(INVITE_URL);
    await page.getByRole("link", { name: "I already have an account" }).click();

    await page.route("**/api/v1/auth/login", (route) =>
      route.fulfill({
        json: {
          accessToken: "fake.access.token",
          refreshToken: "fake-refresh-token",
          expiresIn: 900,
          user: {
            id: CURRENT_USER.id,
            email: CURRENT_USER.email,
            name: CURRENT_USER.name,
            googleId: null,
            createdAt: CURRENT_USER.createdAt,
            updatedAt: CURRENT_USER.createdAt,
          },
        },
      }),
    );
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: CURRENT_USER }),
    );

    await page.getByLabel("Email").fill(CURRENT_USER.email);
    await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery");
    await page.getByRole("button", { name: "Sign in" }).click();

    // Without this the invitation is simply lost, and for an unverified account
    // it can't be recovered from /orgs either.
    await page.waitForURL(`**${INVITE_URL}`);
  });

  test("ignores an off-site next parameter", async ({ page }) => {
    await page.goto("/login?next=https://evil.example/steal");

    // An unchecked redirect target from a query string turns a login page into a
    // convincing phishing hop. `safeInternalPath` collapses it to the default.
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /evil\.example/ }),
    ).toHaveCount(0);
  });
});

test.describe("arriving signed in", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await seedSession(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: CURRENT_USER }),
    );
  });

  test("redeems the token only when the user says so", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/v1/orgs/invitations/accept", (route) => {
      calls += 1;
      return route.fulfill({
        status: 201,
        json: {
          id: "membership-new",
          userId: CURRENT_USER.id,
          orgId: OTHER_ORG.id,
          role: "ADMIN",
          createdAt: new Date().toISOString(),
        },
      });
    });
    await mockOrgsLanding(page);
    await page.route(`**/api/v1/orgs/${OTHER_ORG.id}/members`, (route) =>
      route.fulfill({ json: [] }),
    );

    await page.goto(INVITE_URL);

    // Joining an organization is a state change; a link that performs one on
    // arrival is a link a mail scanner can trigger.
    await expect(
      page.getByRole("heading", { name: /accept this invitation/i, level: 1 }),
    ).toBeVisible();
    expect(calls).toBe(0);

    const request = page.waitForRequest("**/api/v1/orgs/invitations/accept");
    await page.getByRole("button", { name: "Accept invitation" }).click();

    expect(JSON.parse((await request).postData() ?? "{}")).toEqual({
      token: INVITATION_TOKEN,
    });
    await page.waitForURL(`**/orgs/${OTHER_ORG.id}`);
  });

  test("offers to sign out when the invitation is for another address", async ({
    page,
  }) => {
    await page.route("**/api/v1/orgs/invitations/accept", (route) =>
      route.fulfill({
        status: 403,
        json: {
          statusCode: 403,
          message: "This invitation was issued to a different email address",
          error: "Forbidden",
        },
      }),
    );

    await page.goto(INVITE_URL);
    await page.getByRole("button", { name: "Accept invitation" }).click();

    await expect(page.getByText(/you can.t accept this invitation/i)).toBeVisible();
    // A 403 here is an answer about the invitation. The global handler would
    // have sent the user to /orgs and thrown the explanation away.
    await expect(page).toHaveURL(new RegExp(INVITATION_TOKEN));
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  test("explains an already-used invitation", async ({ page }) => {
    await page.route("**/api/v1/orgs/invitations/accept", (route) =>
      route.fulfill({
        status: 409,
        json: {
          statusCode: 409,
          message: "Invitation has already been accepted",
          error: "Conflict",
        },
      }),
    );

    await page.goto(INVITE_URL);
    await page.getByRole("button", { name: "Accept invitation" }).click();

    await expect(page.getByText(/already accepted/i)).toBeVisible();
  });
});
