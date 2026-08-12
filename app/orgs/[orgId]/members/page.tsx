import type { Metadata } from "next";
import { MembersScreen } from "@/components/orgs/members-screen";

export const metadata: Metadata = {
  title: "Members · Sift",
  robots: { index: false, follow: false },
};

export default async function MembersPage({
  params,
}: PageProps<"/orgs/[orgId]/members">) {
  const { orgId } = await params;

  return <MembersScreen orgId={orgId} />;
}
