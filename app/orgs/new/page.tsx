import type { Metadata } from "next";
import { AppShell, ContentSurface } from "@/components/app/app-shell";
import { CreateOrgScreen } from "@/components/orgs/create-org-screen";

export const metadata: Metadata = {
  title: "New organization · Sift",
  robots: { index: false, follow: false },
};

/**
 * `POST /orgs` - an *additional* organization for an existing user. Founding the
 * first one happens at signup; naming it happens at `/welcome`.
 *
 * No `orgId` in the shell: there isn't one until this form succeeds.
 */
export default function NewOrgPage() {
  return (
    <AppShell>
      <ContentSurface width="prose">
        <CreateOrgScreen />
      </ContentSurface>
    </AppShell>
  );
}
