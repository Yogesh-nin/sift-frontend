import { api } from "@/lib/api-client";
import type { OrgSummary, OrgWithRole } from "@/lib/api-types";

/** GET /orgs — every org the caller belongs to, flattened with their role in each. */
export function listMyOrgs(): Promise<OrgWithRole[]> {
  return api.get<OrgWithRole[]>("/orgs");
}

/**
 * PATCH /orgs/:orgId — rename an organization. OWNER or ADMIN only.
 *
 * Signup no longer collects an org name, so every founder's first organization
 * starts as "<their name>'s Organization". This is how it gets a real one, and
 * it's what the /welcome step calls.
 */
export function renameOrg(orgId: string, name: string): Promise<OrgSummary> {
  return api.patch<OrgSummary>(`/orgs/${orgId}`, { name });
}
