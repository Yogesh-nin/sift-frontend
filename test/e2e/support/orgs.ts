import type { Page } from "@playwright/test";
import { CURRENT_USER, MY_ORGS, ORG_ID, ORG_NAME } from "./auth";

/**
 * Fixtures and route mocks for the organization screens.
 *
 * Two matching rules bite repeatedly here and are worth stating once:
 *
 * 1. `**​/api/v1/orgs` matches the list endpoint and *not* `/orgs/<id>/members` -
 *    `**​/api/v1/orgs/**` is the opposite. They are always separate routes.
 * 2. Playwright tries handlers in **reverse** registration order, so a spec that
 *    needs a narrower answer registers it *after* the general one.
 *
 * `GET /orgs` and `POST /orgs` are the same URL, so anything mocking both has to
 * branch on the method rather than registering twice.
 */

export { ORG_ID, ORG_NAME };

export const OTHER_ORG = {
  id: "org-2",
  name: "Globex",
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
  role: "MEMBER" as const,
};

export const OWN_MEMBERSHIP_ID = "membership-1";
export const OTHER_MEMBERSHIP_ID = "membership-2";

export const MEMBERS = [
  {
    id: OWN_MEMBERSHIP_ID,
    role: "OWNER",
    createdAt: "2026-01-01T00:00:00.000Z",
    user: { id: CURRENT_USER.id, email: CURRENT_USER.email, name: "Alice" },
  },
  {
    id: OTHER_MEMBERSHIP_ID,
    role: "MEMBER",
    createdAt: "2026-03-01T00:00:00.000Z",
    user: { id: "user-2", email: "bob@example.com", name: "Bob" },
  },
];

export const INVITATION_TOKEN = "a".repeat(64);
export const INVITATION_ID = "invitation-1";

/**
 * The `POST /orgs/:orgId/invitations` response - the raw row.
 *
 * Deliberately *not* the same shape as `orgInvitationFixture`. The list endpoint
 * has its own `select` (expanded `invitedBy`, computed `expired`, no `orgId`),
 * and using one fixture for both would let a shape mismatch pass unnoticed.
 */
export function invitationFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: INVITATION_ID,
    orgId: ORG_ID,
    email: "carol@example.com",
    role: "MEMBER",
    token: INVITATION_TOKEN,
    invitedById: CURRENT_USER.id,
    expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    acceptedAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

/** One row of `GET /orgs/:orgId/invitations` - the org-side list. */
export function orgInvitationFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: INVITATION_ID,
    email: "carol@example.com",
    role: "MEMBER",
    token: INVITATION_TOKEN,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    invitedBy: { id: CURRENT_USER.id, email: CURRENT_USER.email, name: "Alice" },
    // Server-computed, so a spec sets it directly rather than back-dating
    // `expiresAt` and hoping the client agrees about "now".
    expired: false,
    ...overrides,
  };
}

/** One invitation addressed to the signed-in user - note: no token, by design. */
export function pendingInvitationFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "invitation-9",
    role: "ADMIN",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    org: { id: OTHER_ORG.id, name: OTHER_ORG.name },
    invitedBy: { id: "user-3", email: "dana@globex.com", name: "Dana" },
    ...overrides,
  };
}

/** `GET /orgs/:orgId/members`, plus the pending list an admin also sees. */
export async function mockOrgDetail(
  page: Page,
  {
    members = MEMBERS,
    invitations = [] as unknown[],
  }: { members?: unknown[]; invitations?: unknown[] } = {},
) {
  await page.route(`**/api/v1/orgs/${ORG_ID}/members`, (route) =>
    route.fulfill({ json: members }),
  );
  await page.route(`**/api/v1/orgs/${ORG_ID}/invitations`, (route) =>
    route.fulfill({ json: invitations }),
  );
}

/** `GET /orgs` and `POST /orgs` on the one URL, told apart by method. */
export async function mockOrgList(
  page: Page,
  { orgs = MY_ORGS, created = OTHER_ORG }: { orgs?: unknown[]; created?: unknown } = {},
) {
  await page.route("**/api/v1/orgs", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 201, json: created })
      : route.fulfill({ json: orgs }),
  );
}
