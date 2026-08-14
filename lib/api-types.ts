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

/**
 * backend: src/orgs/dto/org-detail-response.dto.ts — OrgDetailDto
 *
 * `GET /orgs/:orgId`. Exists for the counts: `documentCount` cannot be derived by
 * a client, because the document list is keyset-paginated and a client only ever
 * holds one page. `documentLimit` ships with it so the UI can warn *before* a
 * create fails with 402 rather than after.
 */
export interface OrgDetail extends Organization {
  plan: string;
  memberCount: number;
  documentCount: number;
  documentLimit: number;
}

/* ---------------------------------------------------------------- *
 * Documents
 * ---------------------------------------------------------------- */

/**
 * backend: src/prisma/schema.prisma — EmbeddingStatus
 *
 * Where a document stands relative to its search embeddings. **Every document is
 * `PENDING` today**: the M3 worker that moves it on doesn't exist yet, so nothing
 * ever transitions. That is why `lib/documents-config.ts` keeps this off the
 * screen — see the note there before rendering it anywhere.
 */
export type EmbeddingStatus = "PENDING" | "PROCESSING" | "READY" | "FAILED";

/** backend: src/documents/dto/document-response.dto.ts — DocumentAuthorDto */
export interface DocumentPerson {
  id: string;
  name: string | null;
  email: string;
}

/**
 * backend: src/documents/dto/document-response.dto.ts — DocumentSummaryDto
 *
 * What the list returns. **`content` is absent by design** — a page of documents
 * at the maximum length would be a multi-megabyte response for a view that renders
 * titles. Fetch by id to read one.
 */
export interface DocumentSummary {
  id: string;
  title: string;
  /**
   * Send this back in a PATCH. The backend compare-and-swaps on it, so an edit
   * built from a stale version is a 409 rather than a silent overwrite.
   */
  version: number;
  embeddingStatus: EmbeddingStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: DocumentPerson;
  /**
   * Who last saved an edit — `null` when nobody has, which is a different fact
   * from "the author edited it". Deliberately not seeded from `createdBy`, so a
   * UI can show one line or two rather than always two.
   */
  updatedBy: DocumentPerson | null;
}

/** backend: DocumentDto — the summary plus the body. Raw markdown; see `components/documents/markdown.tsx`. */
export interface Document extends DocumentSummary {
  /**
   * **Unsanitized markdown, exactly as some other member of this organization
   * typed it.** The backend stores it verbatim and says so: escaping is the
   * renderer's job. Never interpolate this into HTML — it goes through
   * `<Markdown>` and nowhere else.
   */
  content: string;
}

/** backend: src/documents/dto/document-response.dto.ts — PaginatedDocumentsDto */
export interface PaginatedDocuments {
  data: DocumentSummary[];
  /**
   * Pass as `?cursor=`. `null` means this was the last page.
   *
   * A full page is **not** a reliable signal that more exist — always follow this
   * instead. Opaque: never parse or construct one. It encodes the sort order, so
   * a cursor from one ordering is rejected by the other with a 400.
   */
  nextCursor: string | null;
}

/** backend: src/documents/dto/create-document.dto.ts — CreateDocumentDto */
export interface CreateDocumentPayload {
  title: string;
  /** May be empty — a titled placeholder filled in later is a normal thing to make. */
  content: string;
}

/**
 * backend: src/documents/dto/update-document.dto.ts — UpdateDocumentDto
 *
 * `version` is **required**, and that is the whole point of it: an optional
 * version would make lost-update protection something a client opts into.
 */
export interface UpdateDocumentPayload {
  version: number;
  title?: string;
  /** Omit to leave the body untouched. Resending identical content is treated as no change. */
  content?: string;
}

/** backend: the `?sort=` values on the document list. `created` is the default and the stable one. */
export type DocumentSort = "created" | "updated";

/** Arguments for one page of the document list. */
export interface ListDocumentsParams {
  limit?: number;
  cursor?: string;
  /** Case-insensitive substring match on **title only**. Content search is M4. */
  q?: string;
  sort?: DocumentSort;
}

/** backend: src/common/dto/error-response.dto.ts — every error shares this shape. */
export interface ErrorResponse {
  statusCode: number;
  /** An array when it comes from ValidationPipe, a string otherwise. */
  message: string | string[];
  error: string;
  /**
   * Machine-readable context, present only where an endpoint documents it. The
   * backend allowlists this one key rather than spreading the exception, so
   * anything here was put there deliberately.
   *
   * Known shapes: `PATCH` document 409 → `{ currentVersion, updatedAt }`;
   * document create 402 → `{ limit }`.
   */
  details?: Record<string, unknown>;
}
