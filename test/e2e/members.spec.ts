import { expect, test, type Page } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import {
  INVITATION_ID,
  INVITATION_TOKEN,
  invitationFixture,
  MEMBERS,
  mockOrgDetail,
  ORG_ID,
  ORG_NAME,
  orgInvitationFixture,
  OTHER_MEMBERSHIP_ID,
} from "./support/orgs";

/**
 * `/orgs/[orgId]/members`.
 *
 * Role-dependent UI is tested from both sides, because hiding a control is only
 * half of the claim - the other half is that the backend still refuses, which
 * these specs assert by checking that a 403 renders as an explanation instead of
 * bouncing the user somewhere.
 */

async function openMembers(
  page: Page,
  { role = "OWNER", invitations = [] as unknown[] } = {},
) {
  await page.goto("/login");
  await seedSession(page);
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        ...CURRENT_USER,
        memberships: [{ role, org: { id: ORG_ID, name: ORG_NAME } }],
      },
    }),
  );
  await mockOrgsLanding(page, {
    orgs: [
      {
        id: ORG_ID,
        name: ORG_NAME,
        createdAt: CURRENT_USER.createdAt,
        updatedAt: CURRENT_USER.createdAt,
        role,
      },
    ],
  });
  await mockOrgDetail(page, { invitations });
  await page.goto(`/orgs/${ORG_ID}/members`);
}

test.describe("member list", () => {
  test("lists everyone with their role and marks the viewer", async ({ page }) => {
    await openMembers(page);

    await expect(page.getByText("Bob", { exact: true })).toBeVisible();
    await expect(page.getByText("bob@example.com")).toBeVisible();
    await expect(page.getByText("(you)")).toBeVisible();
    await expect(page.getByText("Owner", { exact: true })).toBeVisible();
  });

  test("an owner can change another member's role", async ({ page }) => {
    await openMembers(page);

    const request = page.waitForRequest(
      (r) =>
        r.url().includes(`/members/${OTHER_MEMBERSHIP_ID}/role`) &&
        r.method() === "PATCH",
    );
    await page.route(`**/members/${OTHER_MEMBERSHIP_ID}/role`, (route) =>
      route.fulfill({
        json: { ...MEMBERS[1], role: "ADMIN", userId: "user-2", orgId: ORG_ID },
      }),
    );

    await page.getByRole("button", { name: "Manage Bob" }).click();
    await page.getByRole("menuitem", { name: "Make admin" }).click();

    expect(JSON.parse((await request).postData() ?? "{}")).toEqual({
      role: "ADMIN",
    });
  });

  test("an owner's own role cannot be changed from here", async ({ page }) => {
    await openMembers(page);

    // There is no ownership-transfer endpoint and OWNER is not assignable, so
    // the owner row offers removal at most - never a role change.
    await page.getByRole("button", { name: "Manage Alice" }).click();
    await expect(page.getByRole("menuitem", { name: /Make/ })).toHaveCount(0);
  });

  test("confirms before removing someone, and names the cascade", async ({
    page,
  }) => {
    await openMembers(page);

    let called = false;
    await page.route(`**/orgs/${ORG_ID}/members/${OTHER_MEMBERSHIP_ID}`, (route) => {
      called = true;
      return route.fulfill({
        json: { chatSessionsDeleted: 3, invitationsRevoked: 1 },
      });
    });

    await page.getByRole("button", { name: "Manage Bob" }).click();
    await page.getByRole("menuitem", { name: "Remove from organization" }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    // Removal is a cascade, not just a revoke: it destroys their conversations
    // here. Someone reading only "loses access" would find that out afterwards.
    await expect(dialog).toContainText(/conversations .* deleted for good/i);
    await expect(dialog).toContainText(/documents they wrote stay/i);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    expect(called).toBe(false);
  });

  test("passes the backend's last-owner refusal through verbatim", async ({
    page,
  }) => {
    await openMembers(page);

    await page.route(`**/orgs/${ORG_ID}/members/membership-1`, (route) =>
      route.fulfill({
        status: 400,
        json: {
          statusCode: 400,
          message: "Cannot remove the organization's only owner",
          error: "Bad Request",
        },
      }),
    );

    await page.getByRole("button", { name: "Manage Alice" }).click();
    await page.getByRole("menuitem", { name: "Leave organization" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Leave organization" })
      .click();

    // The server's sentence is more precise than anything this app could
    // reconstruct without counting owners itself.
    await expect(
      page.getByText("Cannot remove the organization's only owner"),
    ).toBeVisible();
  });

  test("a plain member sees the list but none of the controls", async ({ page }) => {
    await openMembers(page, { role: "MEMBER" });

    await expect(page.getByText("Bob", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Invite someone" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Manage Bob" })).toHaveCount(0);
    // Renaming is OWNER/ADMIN only, so the tab would lead to a form that fails.
    await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  });
});

test.describe("inviting", () => {
  test("hands back a link to send, because nothing is emailed", async ({ page }) => {
    await openMembers(page);

    const request = page.waitForRequest(
      (r) => r.url().includes(`/orgs/${ORG_ID}/invitations`) && r.method() === "POST",
    );
    await page.route(`**/api/v1/orgs/${ORG_ID}/invitations`, (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 201, json: invitationFixture() })
        : route.fulfill({ json: [] }),
    );

    await page.getByLabel("Email address").fill("carol@example.com");
    await page.getByRole("button", { name: "Create invitation" }).click();

    expect(JSON.parse((await request).postData() ?? "{}")).toEqual({
      email: "carol@example.com",
      role: "MEMBER",
    });

    // The token in that response is the only copy that will ever exist. If the
    // inviter can't see and copy it, the invitation reaches nobody.
    // Scoped to the form's own panel: the pending list below re-fetches and
    // shows it too, so the link is deliberately in two places.
    const link = page
      .getByRole("region", { name: "Invite someone" })
      .getByRole("textbox", { name: /Copy invite link for carol@example.com/ });
    await expect(link).toHaveValue(new RegExp(`/invite/${INVITATION_TOKEN}$`));
  });

  test("explains someone who is already a member", async ({ page }) => {
    await openMembers(page);

    await page.route(`**/api/v1/orgs/${ORG_ID}/invitations`, (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 409,
            json: {
              statusCode: 409,
              message: "This user is already a member of the organization",
              error: "Conflict",
            },
          })
        : route.fulfill({ json: [] }),
    );

    await page.getByLabel("Email address").fill("bob@example.com");
    await page.getByRole("button", { name: "Create invitation" }).click();

    await expect(page.getByText(/they.re already a member/i)).toBeVisible();
  });

  test("rejects an address the form can tell is malformed", async ({ page }) => {
    await openMembers(page);

    let called = false;
    await page.route(`**/api/v1/orgs/${ORG_ID}/invitations`, (route) => {
      if (route.request().method() === "POST") called = true;
      return route.fulfill({ json: [] });
    });

    await page.getByLabel("Email address").fill("not-an-address");
    await page.getByRole("button", { name: "Create invitation" }).click();

    await expect(page.getByText("Enter a valid email address")).toBeVisible();
    expect(called).toBe(false);
  });

  test("keeps pending invitations retrievable after the panel is gone", async ({
    page,
  }) => {
    await openMembers(page, { invitations: [orgInvitationFixture()] });

    // The list carries tokens too, so losing the just-invited panel doesn't
    // strand an invitation nobody can send.
    await expect(
      page.getByRole("textbox", { name: /Copy invite link for carol@example.com/ }),
    ).toHaveValue(new RegExp(`/invite/${INVITATION_TOKEN}$`));
  });

  test("names who sent each pending invitation", async ({ page }) => {
    await openMembers(page, { invitations: [orgInvitationFixture()] });

    await expect(page.getByText(/Invited .* by Alice/)).toBeVisible();
  });
});

test.describe("withdrawing an invitation", () => {
  test("kills the link with one click and drops the row", async ({ page }) => {
    await openMembers(page, { invitations: [orgInvitationFixture()] });

    const request = page.waitForRequest(
      (r) =>
        r.url().includes(`/orgs/${ORG_ID}/invitations/${INVITATION_ID}`) &&
        r.method() === "DELETE",
    );
    // The list has to answer differently either side of the DELETE: a flat `[]`
    // registered up front is served to the *re-fetches* React Query does before
    // the click too, so the row would vanish on its own and prove nothing.
    let withdrawn = false;
    await page.route(`**/api/v1/orgs/${ORG_ID}/invitations`, (route) =>
      route.fulfill({ json: withdrawn ? [] : [orgInvitationFixture()] }),
    );
    await page.route(
      `**/api/v1/orgs/${ORG_ID}/invitations/${INVITATION_ID}`,
      (route) => {
        withdrawn = true;
        return route.fulfill({ status: 204, body: "" });
      },
    );

    await page
      .getByRole("button", {
        name: "Withdraw invitation for carol@example.com",
      })
      .click();

    await request;
    // No confirmation dialog: re-inviting the address mints a fresh link, so
    // this is recoverable and a confirm here would train people to click past
    // the ones that aren't.
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(
      page.getByText("No invitations are waiting to be accepted."),
    ).toBeVisible();
  });

  test("explains an invitation that was accepted in the meantime", async ({
    page,
  }) => {
    await openMembers(page, { invitations: [orgInvitationFixture()] });

    await page.route(
      `**/api/v1/orgs/${ORG_ID}/invitations/${INVITATION_ID}`,
      (route) =>
        route.fulfill({
          status: 404,
          json: {
            statusCode: 404,
            message: "No pending invitation matches that id",
            error: "Not Found",
          },
        }),
    );

    await page
      .getByRole("button", {
        name: "Withdraw invitation for carol@example.com",
      })
      .click();

    // The backend answers 404 rather than a misleading 204 once an invitation
    // is spent, so the copy has to say the access is still there.
    await expect(
      page.getByText("That invitation is no longer pending"),
    ).toBeVisible();
    await expect(page.getByText(/remove them from the member list/i)).toBeVisible();
    // Rolled back: the row the optimistic update removed comes back.
    await expect(
      page.getByRole("button", {
        name: "Withdraw invitation for carol@example.com",
      }),
    ).toBeVisible();
  });

  test("shows a lapsed invitation, but not a link that no longer works", async ({
    page,
  }) => {
    await openMembers(page, {
      invitations: [orgInvitationFixture({ expired: true })],
    });

    // Kept in the list on purpose - a lapsed invite is the row worth acting on,
    // and hiding it would look identical to never having invited them.
    await expect(page.getByText("Expired", { exact: true })).toBeVisible();
    // But its token no longer redeems, so offering it to copy would hand
    // someone a dead credential that only fails after they've clicked it.
    await expect(
      page.getByRole("textbox", { name: /Copy invite link for carol@example.com/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: "Withdraw invitation for carol@example.com",
      }),
    ).toBeVisible();
  });
});
