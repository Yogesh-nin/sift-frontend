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
  health: ["health"] as const,
} as const;
