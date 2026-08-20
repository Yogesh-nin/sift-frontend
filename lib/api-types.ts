/**
 * Types mirroring the backend's response DTOs.
 *
 * Hand-written rather than generated: the backend publishes an OpenAPI spec at
 * /docs-json, so these can be swapped for generated types later. Until then,
 * every type here corresponds to a DTO in the backend repo - the file path is
 * noted so drift is easy to check.
 */

/** Roles are per-membership, never global. See docs/auth.md. */
export type Role = "OWNER" | "ADMIN" | "MEMBER";

/** backend: src/auth/dto/auth-response.dto.ts - UserDto */
export interface User {
  id: string;
  email: string;
  name: string | null;
  googleId: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * backend: src/auth/dto/auth-response.dto.ts - AuthResponseDto
 *
 * Returned by signup, login, the OAuth callback, and refresh - all four, identically.
 *
 * Two tokens with different jobs (docs/auth.md, "Two tokens, two different jobs"):
 * the access token is a stateless 15-minute JWT that cannot be revoked, and the
 * refresh token is an opaque 30-day database row that can. Every refresh returns a
 * *new* refresh token and kills the old one, so the client must always store the
 * newest - replaying a spent one is read as theft and ends the session.
 */
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds (900 by default). */
  expiresIn: number;
  user: User;
}

/**
 * backend: src/auth/dto/auth-response.dto.ts - SessionDto
 *
 * One live session - what a user means by "a device". `id` is the token *family*
 * id, not the token's: the token is replaced on every refresh, the family lasts as
 * long as the session, so it is the only id a UI can hold onto.
 */
export interface Session {
  id: string;
  /** True for the session this request was made from - the server decides, from the JWT's `sid`. */
  current: boolean;
  /** Client-supplied. A hint for recognising a device, never evidence. */
  userAgent: string | null;
  ipAddress: string | null;
  startedAt: string;
  /** Last *refresh*. Access-token traffic doesn't touch the database, so this is accurate to one access-token lifetime. */
  lastActiveAt: string;
  expiresAt: string;
}

/** backend: src/auth/dto/auth-response.dto.ts - LogoutAllResponseDto */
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
 * backend: src/auth/dto/auth-response.dto.ts - CurrentUserDto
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
   * Whether the address has actually been *proven* to belong to this account -
   * by clicking the emailed link, redeeming an invitation sent to it, or signing
   * in with Google. While false, `GET /orgs/invitations/mine` and accepting an
   * invitation by id both answer 403 (backend `EmailVerifiedGuard`).
   */
  emailVerified: boolean;
  memberships: MembershipSummary[];
}

/** backend: src/auth/dto/auth-response.dto.ts - VerifyEmailResponseDto */
export interface VerifyEmailResponse {
  email: string;
  emailVerified: true;
}

/**
 * backend: src/orgs/dto/update-org.dto.ts - UpdateOrgDto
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

/** backend: OrgsService.listMyOrgs - the org flattened with the caller's role. */
export interface OrgWithRole extends Organization {
  role: Role;
}

/**
 * backend: the `Membership` row - what accepting an invitation and changing a
 * role return. Note `id` here is the membership id, the same one `Member` carries.
 */
export interface MembershipRecord {
  id: string;
  userId: string;
  orgId: string;
  role: Role;
  createdAt: string;
}

/** backend: src/orgs/dto/create-org.dto.ts - CreateOrgDto */
export interface CreateOrgPayload {
  name: string;
}

/**
 * backend: OrgsService.listMembers
 *
 * `id` is the *membership* id, not the user id - it's what the remove and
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
 * backend: `INVITABLE_ROLES` / `ASSIGNABLE_ROLES`. OWNER is excluded from both -
 * inviting is an ADMIN capability, so granting ownership through it would be
 * privilege escalation, and ownership transfer has no endpoint at all.
 */
export type AssignableRole = Exclude<Role, "OWNER">;

/** backend: src/orgs/dto/invite-member.dto.ts - InviteMemberDto */
export interface InviteMemberPayload {
  email: string;
  role?: AssignableRole;
}

/** backend: src/orgs/dto/update-member-role.dto.ts - UpdateMemberRoleDto */
export interface UpdateMemberRolePayload {
  role: AssignableRole;
}

/**
 * backend: OrgsService.inviteMember - the whole row, straight from the create.
 *
 * `token` is here because no mailer is wired up yet: the POST response *is* the
 * delivery mechanism, so the UI has to surface the invite link itself. That is
 * only safe because this route is OWNER/ADMIN-only - `GET /orgs/invitations/mine`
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
 * backend: OrgsService.listInvitations - `GET /orgs/:orgId/invitations`.
 *
 * **Not the same shape as `Invitation`**, which is why it is its own type rather
 * than an extension of it. M5.1 gave the list an explicit `select`: it expands
 * `invitedBy` into a user, drops `orgId`/`invitedById`/`acceptedAt`, and adds a
 * computed `expired`. Anything that prepends a POST response into this list is a
 * type error now, and should be - the two really are different rows.
 *
 * **`expired` rows are included, not filtered.** This list answers "who hasn't
 * joined yet", and an invitation that timed out is precisely the row an admin
 * needs to act on - hiding it would make a lapsed invite look identical to never
 * having invited them. `PendingInvitation` (the invitee's own list) hides them
 * instead, correctly: an invitee can only act on what still works.
 */
export interface OrgInvitation {
  id: string;
  email: string;
  role: Role;
  token: string;
  createdAt: string;
  expiresAt: string;
  invitedBy: Pick<User, "id" | "email" | "name">;
  expired: boolean;
}

/**
 * backend: OrgsService.removeMember - what `DELETE .../members/:id` answers with.
 *
 * Removal is a cascade, and these counts are the receipt for it: the person's
 * chat sessions **in this organization** are deleted (private to them, with no
 * admin-read surface, so after removal nobody could ever read them) and any
 * unaccepted invitations they sent are withdrawn (a standing grant of access
 * shouldn't outlive the authority that issued it). Documents they wrote stay -
 * those belong to the organization, and authorship is provenance.
 */
export interface RemoveMemberResult {
  chatSessionsDeleted: number;
  invitationsRevoked: number;
}

/**
 * backend: OrgsService.listMyInvitations - an invitation addressed to *me*.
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
 * backend: src/orgs/dto/org-detail-response.dto.ts - OrgDetailDto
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
 * backend: src/prisma/schema.prisma - EmbeddingStatus
 *
 * Where a document stands relative to its search embeddings. Real and moving
 * since M3: saving content sets `PENDING`, a BullMQ worker takes it to
 * `PROCESSING` and then `READY`, typically inside a couple of seconds.
 *
 * `FAILED` is terminal - the reconciler that rescues stranded `PROCESSING`
 * documents deliberately never retries a failed one, so it stays there until
 * somebody asks for a re-embed. See `lib/embedding.ts` for the copy and the
 * polling rules that follow from all this.
 */
export type EmbeddingStatus = "PENDING" | "PROCESSING" | "READY" | "FAILED";

/** backend: src/documents/dto/document-response.dto.ts - DocumentAuthorDto */
export interface DocumentPerson {
  id: string;
  name: string | null;
  email: string;
}

/**
 * backend: src/documents/dto/document-response.dto.ts - DocumentSummaryDto
 *
 * What the list returns. **`content` is absent by design** - a page of documents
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
   * Who last saved an edit - `null` when nobody has, which is a different fact
   * from "the author edited it". Deliberately not seeded from `createdBy`, so a
   * UI can show one line or two rather than always two.
   */
  updatedBy: DocumentPerson | null;
}

/** backend: DocumentDto - the summary plus the body. Raw markdown; see `components/documents/markdown.tsx`. */
export interface Document extends DocumentSummary {
  /**
   * **Unsanitized markdown, exactly as some other member of this organization
   * typed it.** The backend stores it verbatim and says so: escaping is the
   * renderer's job. Never interpolate this into HTML - it goes through
   * `<Markdown>` and nowhere else.
   */
  content: string;
}

/** backend: src/documents/dto/document-response.dto.ts - PaginatedDocumentsDto */
export interface PaginatedDocuments {
  data: DocumentSummary[];
  /**
   * Pass as `?cursor=`. `null` means this was the last page.
   *
   * A full page is **not** a reliable signal that more exist - always follow this
   * instead. Opaque: never parse or construct one. It encodes the sort order, so
   * a cursor from one ordering is rejected by the other with a 400.
   */
  nextCursor: string | null;
}

/** backend: src/documents/dto/create-document.dto.ts - CreateDocumentDto */
export interface CreateDocumentPayload {
  title: string;
  /** May be empty - a titled placeholder filled in later is a normal thing to make. */
  content: string;
}

/**
 * backend: src/documents/dto/update-document.dto.ts - UpdateDocumentDto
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

/**
 * backend: src/documents/dto/chunk-response.dto.ts - ChunkDto
 *
 * One slice of a document, as it was handed to the embedding model.
 *
 * **The vector is deliberately absent** and always will be: 768 floats per chunk
 * is roughly 15KB of JSON that a browser can do nothing with, because similarity
 * search runs in Postgres next to the HNSW index.
 */
export interface Chunk {
  id: string;
  /**
   * Zero-based position in the document. Consecutive chunks **overlap slightly**
   * on purpose, so a sentence straddling a boundary survives in one of them -
   * repeated text between two chunks is the feature, not a bug to render around.
   */
  chunkIndex: number;
  /**
   * The exact text that was embedded, heading-path prefix (`Handbook › Payroll`)
   * and all. It is the text itself, not a summary of it - which is the whole
   * reason this endpoint is worth showing a person.
   */
  content: string;
  /** Estimated locally, not measured by the model. CJK is weighted far above `length / 4`. */
  tokenCount: number;
  createdAt: string;
}

/**
 * backend: src/documents/dto/chunk-response.dto.ts - DocumentChunksDto
 *
 * `GET /orgs/:orgId/documents/:documentId/chunks`. Readable by any member -
 * unlike editing - since it only rearranges content the caller can already fetch
 * in full. Not paginated: a document is capped at 100,000 characters, which is a
 * couple of hundred chunks at the target size.
 */
export interface DocumentChunks {
  documentId: string;
  /** `PENDING`/`PROCESSING` means what's listed here is the *previous* content's chunks, or nothing yet. */
  embeddingStatus: EmbeddingStatus;
  /**
   * The document has been edited since these chunks were built, so they describe
   * older text. Derived by the backend from two recorded hashes rather than a
   * flag something has to remember to set - which is why a worker dying mid-run
   * still leaves the document detectably stale.
   */
  stale: boolean;
  chunkCount: number;
  /** Sum of the estimates - what embedding this document costs. */
  totalTokens: number;
  data: Chunk[];
}

/**
 * backend: src/documents/dto/chunk-response.dto.ts - ReembedResponseDto
 *
 * The 202 from `POST .../reembed`. `embeddingStatus` is always `PENDING`: the
 * work is queued, not done.
 */
export interface ReembedResponse {
  documentId: string;
  embeddingStatus: EmbeddingStatus;
}

/** backend: the `?sort=` values on the document list. `created` is the default and the stable one. */
export type DocumentSort = "created" | "updated";

/** Arguments for one page of the document list. */
export interface ListDocumentsParams {
  limit?: number;
  cursor?: string;
  /**
   * Case-insensitive substring match on **title only** - bodies are not searched
   * here. Searching inside documents is `/orgs/:orgId/search`, which matches by
   * meaning; this stays a literal title filter so a keyset-paginated list is
   * navigable without one.
   */
  q?: string;
  sort?: DocumentSort;
}

/* ---------------------------------------------------------------- *
 * Search
 * ---------------------------------------------------------------- */

/**
 * backend: src/search/dto/search-response.dto.ts - SearchHitDocumentDto
 *
 * The document a hit came from, projected to what a result needs to link back.
 */
export interface SearchHitDocument {
  id: string;
  title: string;
  /**
   * The document was edited after these chunks were embedded, so the snippet is
   * **older text than the document now contains**.
   *
   * The backend returns stale hits rather than hiding them, deliberately: a
   * document vanishing from search on every edit - indefinitely, if the indexing
   * worker is down - is worse than showing slightly old text with a note. Derived
   * from two recorded hashes, the same fact `DocumentChunks.stale` reports.
   */
  stale: boolean;
}

/**
 * backend: src/search/dto/search-response.dto.ts - SearchHitDto
 *
 * One chunk, ranked against the query by meaning.
 */
export interface SearchHit {
  /** The chunk id. Chunks are replaced wholesale on re-embed, so this is not stable across edits. */
  id: string;
  /**
   * Cosine similarity, roughly `[-1, 1]`, higher is closer.
   *
   * **Not shown to anyone, and not filtered on.** Unrelated text scores around
   * 0.54 with this model and a real match around 0.67, so there is no value that
   * separates relevant from irrelevant - the backend measured a *correct* top hit
   * at 0.5738 and a *wrong* runner-up in another query at 0.5772. Only the
   * ordering within one response carries information, which is why the UI renders
   * rank and never a number. Kept on the type because it is real, and because a
   * future relevance-debugging view is the honest place for it.
   */
  score: number;
  /** Zero-based position in its document - use it to put several hits from one document back in reading order. */
  chunkIndex: number;
  /**
   * The text that was embedded, including the `Handbook › Payroll` breadcrumb
   * prefix when the chunk sits under headings. See `lib/chunk-snippet.ts` - the
   * breadcrumb is part of this string rather than a separate field.
   *
   * Written by another member of the organization and **not sanitized**. It is
   * rendered as plain text, never as markdown or HTML.
   */
  content: string;
  tokenCount: number;
  document: SearchHitDocument;
}

/**
 * backend: src/search/dto/search-response.dto.ts - SearchResultsDto
 *
 * Shares the list envelope, but **`nextCursor` is always `null`**: search returns
 * a ranked top-K and does not paginate. Past the index's candidate list the
 * ordering stops meaning anything, and the query vector is 768 floats that cannot
 * ride in a cursor, so every extra page would re-embed the query for results
 * nobody wants. Raise `limit` or ask a better question instead - do not build
 * infinite scroll against this.
 */
export interface SearchResults {
  data: SearchHit[];
  nextCursor: string | null;
}

/** Arguments for one search. `q` is required - there is no "browse" mode. */
export interface SearchParams {
  q: string;
  limit?: number;
}

/* ---------------------------------------------------------------- *
 * Chat
 * ---------------------------------------------------------------- */

/**
 * backend: src/chat/dto/chat-response.dto.ts - CitationDto
 *
 * One passage the answer was grounded in, as it stood **when the answer was
 * generated**. Stored alongside the message as a jsonb snapshot rather than a
 * foreign key, because chunks are deleted and recreated on every re-embed - so
 * `chunkId` may no longer resolve, and `documentTitle` may no longer be the
 * document's title. That is the point of the snapshot: it records what was
 * actually read, not what the corpus says today.
 */
export interface Citation {
  /** The bracketed number the answer cites, as in `[2]`. 1-based. */
  marker: number;
  /** Historical - chunks are replaced wholesale on re-embed. */
  chunkId: string;
  documentId: string;
  /** The title at generation time, not necessarily the current one. */
  documentTitle: string;
  chunkIndex: number;
  /**
   * Cosine similarity, and **not rendered**, for the same reason `SearchHit.score`
   * isn't: the backend measured a correctly *refused* question scoring 0.6190 -
   * higher than the 0.5732 top hit of a question it answered correctly and in
   * full. There is no threshold, and any rendering of the number implies one.
   */
  score: number;
  /** The source document had been edited but not re-embedded, so this text is older than the document. */
  stale: boolean;
}

/** backend: MessageRole. Only two, and the backend never emits a system message to a client. */
export type ChatRole = "USER" | "ASSISTANT";

/** backend: src/chat/dto/chat-response.dto.ts - ChatMessageDto */
export interface ChatMessage {
  id: string;
  role: ChatRole;
  /**
   * Markdown. On an assistant message it is **model output** containing `[n]`
   * markers matching `citations`; on a user message it is what someone typed.
   * Neither is sanitized, and both go through `<Markdown>` like a document body.
   */
  content: string;
  /** Empty on user messages, and empty when retrieval found nothing - which is the case the answer should be a refusal. */
  citations: Citation[];
  createdAt: string;
}

/**
 * backend: src/chat/dto/chat-response.dto.ts - ChatSessionDto
 *
 * **Sessions are private to their creator** - not to the organization. Another
 * member's session id is a 404, deliberately, so there is no listing of "the
 * org's conversations" to build a screen against.
 */
export interface ChatSession {
  id: string;
  /** Null until the first question, which the backend derives the title from. */
  title: string | null;
  turnCount: number;
  /**
   * The ceiling on `turnCount` (200). Exposed so the UI can stop someone *before*
   * the next question is refused with a 409 rather than after they have typed it.
   */
  turnLimit: number;
  createdAt: string;
  /** Last *activity* - taking a turn moves it. The session list's ordering key. */
  updatedAt: string;
}

/** backend: ChatSessionDetailDto - the session plus its whole transcript, oldest first. Not paginated: the turn cap bounds it. */
export interface ChatSessionDetail extends ChatSession {
  messages: ChatMessage[];
}

/** backend: ChatSessionListDto - same envelope as the document list, so one pagination code path serves both. */
export interface ChatSessionList {
  data: ChatSession[];
  nextCursor: string | null;
}

/**
 * backend: src/chat/dto/chat-response.dto.ts - ChatAnswerDto
 *
 * The payload of the stream's terminating `done` event, and the only place the
 * persisted message ids appear. Everything in it is server-assigned, which is
 * what makes writing it straight into the cache safe (see `use-chat-turn.ts`).
 */
export interface ChatAnswer {
  sessionId: string;
  userMessageId: string;
  assistantMessageId: string;
  /** The complete answer - identical to the concatenated deltas. */
  content: string;
  citations: Citation[];
  /** Present only on the first turn, when the session was titled from the question. */
  title?: string;
  model: string;
}

/** backend: src/chat/dto/chat-request.dto.ts - CreateChatSessionDto. Leave `title` out: the first question names it. */
export interface CreateChatSessionPayload {
  title?: string;
}

/** backend: RenameChatSessionDto */
export interface RenameChatSessionPayload {
  title: string;
}

/** backend: AskDto. The question is embedded and matched by meaning, so it need share no words with the passage that answers it. */
export interface AskPayload {
  question: string;
}

/** Arguments for one page of the session list. */
export interface ListChatSessionsParams {
  limit?: number;
  cursor?: string;
}

/** backend: src/common/dto/error-response.dto.ts - every error shares this shape. */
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
   * document create 402 → `{ limit }`. The re-embed 409 carries none - it means
   * "already being embedded", which needs no parameters.
   */
  details?: Record<string, unknown>;
}
