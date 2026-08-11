import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { OAuthCallbackScreen } from "@/components/auth/oauth-callback-screen";

export const metadata: Metadata = {
  title: "Signing in · Sift",
  // A transient handoff page with a token in the URL — keep it out of indexes.
  robots: { index: false, follow: false },
};

/**
 * Deliberately outside the `(auth)` route group: that layout bounces anyone who
 * already holds a token, which would race this page's own job of consuming a new
 * one. It renders the same shell directly instead.
 */
export default function OAuthCallbackPage() {
  return (
    <AuthShell>
      <OAuthCallbackScreen />
    </AuthShell>
  );
}
