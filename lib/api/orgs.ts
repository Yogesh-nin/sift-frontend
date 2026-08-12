import { api } from "@/lib/api-client";
import type {
  AssignableRole,
  Invitation,
  InviteMemberPayload,
  Member,
  MembershipRecord,
  Organization,
  OrgWithRole,
  PendingInvitation,
} from "@/lib/api-types";

/**
 * The organization endpoints, as plain functions. No React, no navigation.
 *
 * Every org-scoped call names its org in the path. There is no "current org"
 * parameterless variant of any of these and there must not be: the backend
 * re-verifies membership against `:orgId` on every request precisely because it
 * refuses to trust an ambient context, and a helper that hid the id here would
 * be the frontend quietly inventing one.
 */

/* ---------------------------------------------------------------- *
 * Organizations
 * ---------------------------------------------------------------- */

/** GET /orgs — every org the caller belongs to, flattened with their role in each. */
export function listMyOrgs(): Promise<OrgWithRole[]> {
  return api.get<OrgWithRole[]>("/orgs");
}

/** POST /orgs — the creator becomes its OWNER. */
export function createOrg(name: string): Promise<Organization> {
  return api.post<Organization>("/orgs", { name });
}

/**
 * PATCH /orgs/:orgId — rename an organization. OWNER or ADMIN only.
 *
 * Signup no longer collects an org name, so every founder's first organization
 * starts as "<their name>'s Organization". This is how it gets a real one, and
 * it's what both the /welcome step and org settings call.
 */
export function renameOrg(orgId: string, name: string): Promise<Organization> {
  return api.patch<Organization>(`/orgs/${orgId}`, { name });
}

/* ---------------------------------------------------------------- *
 * Members
 * ---------------------------------------------------------------- */

/** GET /orgs/:orgId/members — any member may read this, not just admins. */
export function listMembers(orgId: string): Promise<Member[]> {
  return api.get<Member[]>(`/orgs/${orgId}/members`);
}

/**
 * DELETE /orgs/:orgId/members/:membershipId — OWNER or ADMIN.
 *
 * Two refusals worth rendering rather than swallowing: an ADMIN removing an
 * OWNER is 403, and removing the last remaining OWNER is 400 — including an
 * owner trying to remove themselves.
 */
export function removeMember(
  orgId: string,
  membershipId: string,
): Promise<void> {
  return api.delete<void>(`/orgs/${orgId}/members/${membershipId}`);
}

/**
 * PATCH /orgs/:orgId/members/:membershipId/role — OWNER only.
 *
 * `role` cannot be OWNER: there is no ownership-transfer endpoint, so every call
 * here is a promotion to ADMIN or a demotion to MEMBER. Demoting the last
 * remaining OWNER is a 400.
 */
export function updateMemberRole(
  orgId: string,
  membershipId: string,
  role: AssignableRole,
): Promise<MembershipRecord> {
  return api.patch<MembershipRecord>(
    `/orgs/${orgId}/members/${membershipId}/role`,
    { role },
  );
}

/* ---------------------------------------------------------------- *
 * Invitations — the org's side
 * ---------------------------------------------------------------- */

/**
 * POST /orgs/:orgId/invitations — OWNER or ADMIN. 409 if already a member.
 *
 * **The response is the delivery mechanism.** No mailer is wired up, so the
 * returned `token` is the only copy of the invite link that will ever exist, and
 * the UI has to put it in front of the inviter to send by hand. There is also no
 * endpoint to revoke or re-send one, so a typo'd address is simply a dead
 * invitation for seven days.
 */
export function inviteMember(
  orgId: string,
  payload: InviteMemberPayload,
): Promise<Invitation> {
  return api.post<Invitation>(`/orgs/${orgId}/invitations`, payload);
}

/** GET /orgs/:orgId/invitations — unaccepted invitations. OWNER or ADMIN. */
export function listInvitations(orgId: string): Promise<Invitation[]> {
  return api.get<Invitation[]>(`/orgs/${orgId}/invitations`);
}

/* ---------------------------------------------------------------- *
 * Invitations — the invitee's side
 * ---------------------------------------------------------------- */

/**
 * GET /orgs/invitations/mine — invitations addressed to the caller.
 *
 * How someone who signed up without clicking their invite link, or through
 * Google (which cannot carry the token through the OAuth redirect), finds it.
 *
 * **403 until the caller's email address is confirmed.** That is not incidental:
 * with no token to present, the email match is the *only* thing authorizing the
 * join, so an unproven address would be a four-step path into someone else's
 * organization. Callers must treat 403 as "confirm your email first", not as a
 * membership problem — which is why the hook opts out of the global 403 → /orgs
 * redirect.
 */
export function listMyInvitations(): Promise<PendingInvitation[]> {
  return api.get<PendingInvitation[]>("/orgs/invitations/mine");
}

/**
 * POST /orgs/invitations/accept — redeem by token, for someone holding the link.
 *
 * Holding a token that was sent to an address is itself proof of that inbox, so
 * this path needs no prior verification and in fact *grants* it.
 */
export function acceptInvitationByToken(
  token: string,
): Promise<MembershipRecord> {
  return api.post<MembershipRecord>("/orgs/invitations/accept", { token });
}

/**
 * POST /orgs/invitations/:invitationId/accept — redeem one listed by
 * `listMyInvitations`, which deliberately hands back no tokens.
 *
 * Requires a confirmed email address, for the reason spelled out above.
 */
export function acceptInvitationById(
  invitationId: string,
): Promise<MembershipRecord> {
  return api.post<MembershipRecord>(
    `/orgs/invitations/${invitationId}/accept`,
  );
}
