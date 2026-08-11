import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";

export const metadata: Metadata = {
  title: "Name your workspace · Sift",
};

/**
 * Shown once, immediately after founding an account.
 *
 * Outside the `(auth)` route group: that layout bounces anyone holding a token,
 * and everyone who reaches this page holds one. It borrows the same shell so the
 * jump from signup doesn't feel like landing in a different product.
 */
export default function WelcomePage() {
  return (
    <AuthShell>
      <WelcomeScreen />
    </AuthShell>
  );
}
