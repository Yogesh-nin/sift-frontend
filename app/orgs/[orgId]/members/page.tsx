import type { Metadata } from "next";
import { ContentSurface } from "@/components/app/app-shell";
import { MembersScreen } from "@/components/orgs/members-screen";

export const metadata: Metadata = {
  title: "Members · Sift",
  robots: { index: false, follow: false },
};

export default async function MembersPage({
  params,
}: PageProps<"/orgs/[orgId]/members">) {
  const { orgId } = await params;

  return (
    <ContentSurface>
      <MembersScreen orgId={orgId} />
    </ContentSurface>
  );
}
