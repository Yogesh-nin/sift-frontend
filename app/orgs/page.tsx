import type { Metadata } from "next";
import { AppShell, ContentSurface } from "@/components/app/app-shell";
import { OrgsScreen } from "@/components/orgs/orgs-screen";

export const metadata: Metadata = {
  title: "Organizations · Sift",
  robots: { index: false, follow: false },
};

/**
 * Where signing in lands (`POST_AUTH_DESTINATION`).
 *
 * No `orgId`: this screen is *about* choosing one, so the shell renders without
 * the switcher.
 */
export default function OrgsPage() {
  return (
    <AppShell>
      <ContentSurface>
        <OrgsScreen />
      </ContentSurface>
    </AppShell>
  );
}
