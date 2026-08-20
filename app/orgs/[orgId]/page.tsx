import type { Metadata } from "next";
import { ContentSurface } from "@/components/app/app-shell";
import { OrgOverviewScreen } from "@/components/orgs/org-overview-screen";

export const metadata: Metadata = {
  title: "Organization · Sift",
  robots: { index: false, follow: false },
};

/**
 * The organization's home. `params` is a Promise in Next.js 16, and `orgId` is
 * passed down explicitly rather than read from a context - the same rule the
 * data hooks follow.
 */
export default async function OrgOverviewPage({
  params,
}: PageProps<"/orgs/[orgId]">) {
  const { orgId } = await params;

  return (
    <ContentSurface>
      <OrgOverviewScreen orgId={orgId} />
    </ContentSurface>
  );
}
