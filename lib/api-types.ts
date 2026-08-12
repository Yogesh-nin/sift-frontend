/**
 * Types mirroring the backend's response DTOs.
 *
 * Hand-written rather than generated: the backend publishes an OpenAPI spec at
 * /docs-json, so these can be swapped for generated types later. Until then,
 * every type here corresponds to a DTO in the backend repo — the file path is
 * noted so drift is easy to check.
 */

/** Roles are per-membership, never global. See docs/auth.md. */
export type Role = "OWNER" | "ADMIN" | "MEMBER";

/** backend: src/auth/dto/auth-response.dto.ts — UserDto */
export interface User {
  id: string;
  email: string;
  name: string | null;
  googleId: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * backend: src/auth/dto/auth-response.dto.ts — AuthResponseDto
 *
 * Returned by signup, login, the OAuth callback, and refresh — all four, identically.
 *
 * Two tokens with different jobs (docs/auth.md, "Two tokens, two different jobs"):
 * the access token is a stateless 15-minute JWT that cannot be revoked, and the
 * refresh token is an opaque 30-day database row that can. Every refresh returns a
 * *new* refresh token and kills the old one, so the client must always store the
 * newest — replaying a spent one is read as theft and ends the session.
 */
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds (900 by default). */
  expiresIn: number;
  user: User;
}

/**
 * backend: src/auth/dto/auth-response.dto.ts — SessionDto
 *
 * One live session — what a user means by "a device". `id` is the token *family*
 * id, not the token's: the token is replaced on every refresh, the family lasts as
 * long as the session, so it is the only id a UI can hold onto.
 */
export interface Session {
  id: string;
  /** True for the session this request was made from — the server decides, from the JWT's `sid`. */
  current: boolean;
  /** Client-supplied. A hint for recognising a device, never evidence. */
  userAgent: string | null;
  ipAddress: string | null;
  startedAt: string;
  /** Last *refresh*. Access-token traffic doesn't touch the database, so this is accurate to one access-token lifetime. */
  lastActiveAt: string;
  expiresAt: string;
}

/** backend: src/auth/dto/auth-response.dto.ts — LogoutAllResponseDto */
export interface LogoutAllResponse {
  revokedSessions: number;
}

export interface OrgSummary {
  id: string;
  name: string;
}

export interface MembershipSummary {
  role: Role;
  org: OrgSummary;
}

/**
 * backend: src/auth/dto/auth-response.dto.ts — CurrentUserDto
 *
 * This is how the frontend discovers what the user can act on. The token itself
 * carries no org context, so `memberships` is the only source of truth for
 * "which orgs, and what role in each".
 */
export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  /**
   * Whether the address has actually been *proven* to belong to this account —
   * by clicking the emailed link, redeeming an invitation sent to it, or signing
   * in with Google. While false, `GET /orgs/invitations/mine` and accepting an
   * invitation by id both answer 403 (backend `EmailVerifiedGuard`).
   */
  emailVerified: boolean;
  memberships: MembershipSummary[];
}

/** backend: src/auth/dto/auth-response.dto.ts — VerifyEmailResponseDto */
export interface VerifyEmailResponse {
  email: string;
  emailVerified: true;
}

/**
 * backend: src/orgs/dto/update-org.dto.ts — UpdateOrgDto
 *
 * Signup no longer collects an organization name, so every founder's first org
 * starts with a derived placeholder ("Alice's Organization"). This is how it gets
 * a real one. OWNER or ADMIN only.
 */
export interface UpdateOrgPayload {
  name: string;
}

/** backend: the `Organization` row, as returned by create and rename. */
export interface Organization {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/** backend: OrgsService.listMyOrgs — the org flattened with the caller's role. */
export interface OrgWithRole extends Organization {
  role: Role;
}

/**
 * backend: the `Membership` row — what accepting an invitation and changing a
 * role return. Note `id` here is the membership id, the same one `Member` carries.
 */
export interface MembershipRecord {
  id: string;
  userId: string;
  orgId: string;
  role: Role;
  createdAt: string;
}

/** backend: src/orgs/dto/create-org.dto.ts — CreateOrgDto */
export interface CreateOrgPayload {
  name: string;
}

/**
 * backend: OrgsService.listMembers
 *
 * `id` is the *membership* id, not the user id — it's what the remove and
 * role-change routes take, and the only one of the two that is org-scoped.
 */
export interface Member {
  id: string;
  role: Role;
  createdAt: string;
  user: Pick<User, "id" | "email" | "name">;
}

/**
 * Roles an invitation or a role change may grant.
 *
 * backend: `INVITABLE_ROLES` / `ASSIGNABLE_ROLES`. OWNER is excluded from both —
 * inviting is an ADMIN capability, so granting ownership through it would be
 * privilege escalation, and ownership transfer has no endpoint at all.
 */
export type AssignableRole = Exclude<Role, "OWNER">;

/** backend: src/orgs/dto/invite-member.dto.ts — InviteMemberDto */
export interface InviteMemberPayload {
  email: string;
  role?: AssignableRole;
}

/** backend: src/orgs/dto/update-member-role.dto.ts — UpdateMemberRoleDto */
export interface UpdateMemberRolePayload {
  role: AssignableRole;
}

/**
 * backend: OrgsService.inviteMember and listInvitations — the whole row.
 *
 * `token` is here because no mailer is wired up yet: the POST response *is* the
 * delivery mechanism, so the UI has to surface the invite link itself. That is
 * only safe because this route is OWNER/ADMIN-only — `GET /orgs/invitations/mine`
 * deliberately omits the token (see `PendingInvitation`).
 */
export interface Invitation {
  id: string;
  orgId: string;
  email: string;
  role: Role;
  token: string;
  invitedById: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

/**
 * backend: OrgsService.listMyInvitations — an invitation addressed to *me*.
 *
 * Deliberately token-less: a token is a bearer credential meant for the email
 * channel, and these are redeemed by id instead. Requires a confirmed email
 * address; without one the route is a 403, which is why `/orgs` has to handle
 * "not verified yet" rather than assuming an empty list.
 */
export interface PendingInvitation {
  id: string;
  role: Role;
  createdAt: string;
  expiresAt: string;
  org: OrgSummary;
  invitedBy: Pick<User, "id" | "email" | "name">;
}

/** backend: src/common/dto/error-response.dto.ts — every error shares this shape. */
export interface ErrorResponse {
  statusCode: number;
  /** An array when it comes from ValidationPipe, a string otherwise. */
  message: string | string[];
  error: string;
}
