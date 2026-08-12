import type { Metadata } from "next";
import { OrgSettingsScreen } from "@/components/orgs/org-settings-screen";

export const metadata: Metadata = {
  title: "Settings · Sift",
  robots: { index: false, follow: false },
};

export default async function OrgSettingsPage({
  params,
}: PageProps<"/orgs/[orgId]/settings">) {
  const { orgId } = await params;

  return <OrgSettingsScreen orgId={orgId} />;
}
