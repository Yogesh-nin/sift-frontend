import { expect, test } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import {
  mockOrgList,
  mockOrgDetail,
  ORG_ID,
  ORG_NAME,
  OTHER_ORG,
  pendingInvitationFixture,
} from "./support/orgs";

/**
 * `/orgs` and `/orgs/new` - choosing an organization, and creating one.
 *
 * The through-line: **an organization is a place in the URL, not a selection in
 * state.** Every assertion about switching below checks the address bar, because
 * that is what makes a refresh survivable and what the backend's `:orgId` model
 * requires.
 */

async function signedIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await seedSession(page);
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: CURRENT_USER }),
  );
}

test.describe("/orgs", () => {
  test("lists each organization with the caller's role in it", async ({ page }) => {
    await signedIn(page);
    await mockOrgsLanding(page, {
      orgs: [
        { ...OTHER_ORG, id: ORG_ID, name: ORG_NAME, role: "OWNER" },
        OTHER_ORG,
      ],
    });

    await page.goto("/orgs");

    await expect(page.getByRole("link", { name: new RegExp(ORG_NAME) })).toBeVisible();
    // Role is per organization - owner here, member there, on one screen.
    await expect(page.getByText("Owner", { exact: true })).toBeVisible();
    await expect(page.getByText("Member", { exact: true })).toBeVisible();
  });

  test("offers a way out when the user is in no organization at all", async ({
    page,
  }) => {
    await signedIn(page);
    await mockOrgsLanding(page, { orgs: [] });

    await page.goto("/orgs");

    // Reachable: an owner can be removed, and a member can leave.
    await expect(page.getByText(/not in any organization yet/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "New organization" }).first(),
    ).toBeVisible();
  });

  test("accepts an invitation by id and lands in that organization", async ({
    page,
  }) => {
    await signedIn(page);
    await mockOrgsLanding(page, { invitations: [pendingInvitationFixture()] });
    await mockOrgDetail(page);
    await page.route(`**/api/v1/orgs/${OTHER_ORG.id}/members`, (route) =>
      route.fulfill({ json: [] }),
    );

    const request = page.waitForRequest(
      (r) =>
        r.url().includes("/orgs/invitations/invitation-9/accept") &&
        r.method() === "POST",
    );
    await page.route("**/api/v1/orgs/invitations/invitation-9/accept", (route) =>
      route.fulfill({
        status: 201,
        json: {
          id: "membership-new",
          userId: CURRENT_USER.id,
          orgId: OTHER_ORG.id,
          role: "ADMIN",
          createdAt: new Date().toISOString(),
        },
      }),
    );

    await page.goto("/orgs");
    await page.getByRole("button", { name: `Join ${OTHER_ORG.name}` }).click();

    await request;
    // Staying on /orgs to watch a row move between two lists reads as nothing
    // having happened; the point of accepting is to be in the org.
    await page.waitForURL(`**/orgs/${OTHER_ORG.id}`);
  });

  test("explains an invitation that has expired, without redirecting", async ({
    page,
  }) => {
    await signedIn(page);
    await mockOrgsLanding(page, { invitations: [pendingInvitationFixture()] });
    await page.route("**/api/v1/orgs/invitations/invitation-9/accept", (route) =>
      route.fulfill({
        status: 400,
        json: {
          statusCode: 400,
          message: "Invitation has expired",
          error: "Bad Request",
        },
      }),
    );

    await page.goto("/orgs");
    await page.getByRole("button", { name: `Join ${OTHER_ORG.name}` }).click();

    await expect(page.getByText(/this invitation has expired/i)).toBeVisible();
    await expect(page).toHaveURL(/\/orgs$/);
  });
});

test.describe("/orgs/new", () => {
  test("creates an organization and goes straight into it", async ({ page }) => {
    await signedIn(page);
    await mockOrgList(page, { created: OTHER_ORG });
    await page.route("**/api/v1/orgs/invitations/mine", (route) =>
      route.fulfill({ json: [] }),
    );
    await page.route(`**/api/v1/orgs/${OTHER_ORG.id}/members`, (route) =>
      route.fulfill({ json: [] }),
    );

    const request = page.waitForRequest(
      (r) => r.url().endsWith("/api/v1/orgs") && r.method() === "POST",
    );

    await page.goto("/orgs/new");
    await page.getByLabel("Organization name").fill("Globex");
    await page.getByRole("button", { name: "Create organization" }).click();

    expect(JSON.parse((await request).postData() ?? "{}")).toEqual({
      name: "Globex",
    });
    await page.waitForURL(`**/orgs/${OTHER_ORG.id}`);
  });

  test("refuses to submit an empty name", async ({ page }) => {
    await signedIn(page);

    let called = false;
    await page.route("**/api/v1/orgs", (route) => {
      called = route.request().method() === "POST";
      return route.fulfill({ json: [] });
    });

    await page.goto("/orgs/new");
    await page.getByRole("button", { name: "Create organization" }).click();

    await expect(page.getByText("Give your workspace a name")).toBeVisible();
    expect(called).toBe(false);
  });
});

test.describe("the org switcher", () => {
  test("switches organizations by navigating, not by mutating state", async ({
    page,
  }) => {
    await signedIn(page);
    await mockOrgsLanding(page, {
      orgs: [
        { ...OTHER_ORG, id: ORG_ID, name: ORG_NAME, role: "OWNER" },
        OTHER_ORG,
      ],
    });
    await mockOrgDetail(page);
    await page.route(`**/api/v1/orgs/${OTHER_ORG.id}/members`, (route) =>
      route.fulfill({ json: [] }),
    );

    await page.goto(`/orgs/${ORG_ID}/members`);
    await page.getByRole("button", { name: new RegExp(ORG_NAME) }).click();
    await page.getByRole("menuitem", { name: new RegExp(OTHER_ORG.name) }).click();

    // The org's overview, not the equivalent sub-page: a path tail from the org
    // being left can contain ids that don't exist in the one being entered.
    await page.waitForURL(`**/orgs/${OTHER_ORG.id}`);
  });
});
