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
  memberships: MembershipSummary[];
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

/** backend: OrgsService.listMyOrgs — the org flattened with the caller's role. */
export interface OrgWithRole {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  role: Role;
}

/** backend: OrgsService.listMembers */
export interface Member {
  id: string;
  role: Role;
  createdAt: string;
  user: Pick<User, "id" | "email" | "name">;
}

/**
 * backend: OrgsService.inviteMember
 *
 * `token` is returned in the response because no mailer is wired up yet — the
 * UI has to surface the invite link itself. See docs/auth.md, "Not built yet".
 */
export interface Invitation {
  id: string;
  email: string;
  role: Role;
  token: string;
  expiresAt: string;
  createdAt: string;
}

/** backend: src/common/dto/error-response.dto.ts — every error shares this shape. */
export interface ErrorResponse {
  statusCode: number;
  /** An array when it comes from ValidationPipe, a string otherwise. */
  message: string | string[];
  error: string;
}
