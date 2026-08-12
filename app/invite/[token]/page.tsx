import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { AcceptInviteScreen } from "@/components/orgs/accept-invite-screen";

export const metadata: Metadata = {
  title: "Join an organization · Sift",
  // The path itself is a single-use credential.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The destination of every invitation link (`lib/invite-link.ts`).
 *
 * Outside the `(auth)` route group deliberately: that layout bounces anyone
 * holding a token, and a signed-in user redeeming an invitation is the *normal*
 * case here, not a mistake. It borrows the same shell so arriving from an email
 * doesn't feel like landing somewhere else.
 *
 * `params` is a Promise in Next.js 16.
 */
export default async function InvitePage({
  params,
}: PageProps<"/invite/[token]">) {
  const { token } = await params;

  return (
    <AuthShell>
      <AcceptInviteScreen token={token} />
    </AuthShell>
  );
}
