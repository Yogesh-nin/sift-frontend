import { AppShell } from "@/components/app/app-shell";
import { OrgMembershipGate } from "@/components/orgs/org-membership-gate";
import { OrgNav } from "@/components/orgs/org-nav";

/**
 * The frame every org-scoped screen hangs off — and the reason `orgId` is in the
 * URL at all.
 *
 * The token carries no organization context, so the backend takes `:orgId` on
 * every request and re-verifies membership. Mirroring that here means switching
 * organizations is a *navigation*: the id changes in the URL, this layout
 * re-renders, and every org-scoped query underneath re-fetches because its query
 * key contains the id. A refresh keeps you where you were, which an ambient
 * "current org" in frontend state could not survive.
 *
 * `params` is a Promise in Next.js 16.
 */
export default async function OrgLayout({
  params,
  children,
}: LayoutProps<"/orgs/[orgId]">) {
  const { orgId } = await params;

  return (
    <AppShell orgId={orgId} nav={<OrgNav orgId={orgId} />}>
      <OrgMembershipGate orgId={orgId}>{children}</OrgMembershipGate>
    </AppShell>
  );
}
