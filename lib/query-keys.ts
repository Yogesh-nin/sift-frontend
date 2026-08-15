/**
 * Central query-key registry.
 *
 * Org-scoped keys take `orgId` as their second element so switching orgs is a
 * different cache entry, not a stale one — the same reason the backend takes
 * `:orgId` per request rather than trusting an ambient context.
 */
export const queryKeys = {
  currentUser: ["auth", "me"] as const,
  sessions: ["auth", "sessions"] as const,
  myOrgs: ["orgs"] as const,
  /** Invitations addressed to *me* — account-scoped, so no orgId. */
  myInvitations: ["invitations", "mine"] as const,
  orgMembers: (orgId: string) => ["orgs", orgId, "members"] as const,
  orgInvitations: (orgId: string) => ["orgs", orgId, "invitations"] as const,
  /** The org row itself, with its counts — `GET /orgs/:orgId`. */
  orgDetail: (orgId: string) => ["orgs", orgId, "detail"] as const,

  /**
   * Everything under one org's documents. Invalidating this prefix catches every
   * filtered/sorted list *and* every individual document at once, which is what a
   * delete needs — a title can appear in caches the mutation never saw.
   */
  documents: (orgId: string) => ["orgs", orgId, "documents"] as const,
  /**
   * One page-set of the list. The filters are part of the key, so searching does
   * not overwrite the unfiltered list's cache and going back to it is instant.
   */
  documentList: (orgId: string, filters: { q?: string; sort?: string }) =>
    ["orgs", orgId, "documents", "list", filters] as const,
  document: (orgId: string, documentId: string) =>
    ["orgs", orgId, "documents", "detail", documentId] as const,
  /**
   * Deliberately nested *under* `document`, so the prefix relationship does the
   * work: invalidating a document refreshes its chunks with it, and deleting one
   * removes them — neither caller has to know this key exists.
   */
  documentChunks: (orgId: string, documentId: string) =>
    ["orgs", orgId, "documents", "detail", documentId, "chunks"] as const,

  /**
   * One search, keyed by the exact query text and size.
   *
   * Not nested under `documents`, even though it reads their chunks: invalidating
   * the document list must not throw away search results, and editing a document
   * does not change what search returns until a background worker has re-embedded
   * it. A cache entry per query text is also what makes going back to a previous
   * search free rather than another paid embedding call.
   */
  searchResults: (orgId: string, q: string, limit: number) =>
    ["orgs", orgId, "search", { q, limit }] as const,

  /**
   * Everything under this org's chat. Account-scoped in effect as well as
   * org-scoped — sessions are private to their creator — but the org still leads
   * the key, because the same user's sessions in two organizations are two
   * different lists and switching orgs must not show the other one's.
   */
  chat: (orgId: string) => ["orgs", orgId, "chat"] as const,
  /** The session list. Its own key so patching one transcript doesn't refetch it. */
  chatSessionList: (orgId: string) => ["orgs", orgId, "chat", "list"] as const,
  /** One session *with its transcript* — the messages are part of this entry, not a separate one. */
  chatSession: (orgId: string, sessionId: string) =>
    ["orgs", orgId, "chat", "detail", sessionId] as const,

  health: ["health"] as const,
} as const;
