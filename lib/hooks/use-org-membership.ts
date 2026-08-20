"use client";

import { useCurrentUser } from "./use-current-user";
import type { MembershipSummary, Role } from "@/lib/api-types";

/**
 * The caller's membership in one specific org - role included.
 *
 * `orgId` is a required argument on purpose. There is no module-level "current
 * org" to fall back on, because a role is only ever a fact about a (user, org)
 * pair: being OWNER of Acme says nothing about Globex.
 *
 * Whatever this returns is for hiding UI, not for security. The backend's
 * OrgMembershipGuard and RolesGuard make the real decision on every request.
 */
export function useOrgMembership(orgId: string) {
  const query = useCurrentUser();

  const membership: MembershipSummary | undefined = query.data?.memberships.find(
    (m) => m.org.id === orgId,
  );

  const role: Role | undefined = membership?.role;

  return {
    ...query,
    membership,
    role,
    /** Undefined while loading - don't treat that as "not a member". */
    isMember: query.data ? membership !== undefined : undefined,
    /** Who may invite and manage members, per docs/auth.md. */
    canManageMembers: role === "OWNER" || role === "ADMIN",
    /** Role changes and org deletion are OWNER-only. */
    canAdministerOrg: role === "OWNER",
  };
}
