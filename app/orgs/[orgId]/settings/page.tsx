import type { Metadata } from "next";
import { ContentSurface } from "@/components/app/app-shell";
import { OrgSettingsScreen } from "@/components/orgs/org-settings-screen";

export const metadata: Metadata = {
  title: "Settings · Sift",
  robots: { index: false, follow: false },
};

export default async function OrgSettingsPage({
  params,
}: PageProps<"/orgs/[orgId]/settings">) {
  const { orgId } = await params;

  return (
    <ContentSurface width="prose">
      <OrgSettingsScreen orgId={orgId} />
    </ContentSurface>
  );
}
