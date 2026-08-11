"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth";
import { queryKeys } from "@/lib/query-keys";
import type { OrgWithRole } from "@/lib/api-types";

/**
 * GET /orgs — the orgs the caller belongs to, each with their role in it.
 *
 * Overlaps with `useCurrentUser().memberships`; this one returns the full org
 * records (timestamps included) and is the better fit for the org switcher.
 */
export function useMyOrgs() {
  return useQuery({
    queryKey: queryKeys.myOrgs,
    queryFn: () => api.get<OrgWithRole[]>("/orgs"),
    enabled: isAuthenticated(),
  });
}
