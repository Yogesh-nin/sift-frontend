import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailScreen } from "@/components/auth/verify-email-screen";

export const metadata: Metadata = {
  title: "Confirm your email · Sift",
  // The URL carries a single-use credential. Keep it out of indexes, and out of
  // the `Referer` sent to anything this page links to.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The destination of the link the backend emails:
 * `FRONTEND_URL/auth/verify-email?token=…`. **That path is a contract with
 * `EmailVerificationService` - renaming this route breaks every link already in
 * someone's inbox.**
 *
 * Outside the `(auth)` route group on purpose: that layout bounces anyone holding
 * a token, and a signed-in user confirming their address is the common case, not
 * an error. It borrows the same shell so it doesn't look like a different product.
 *
 * `searchParams` is a Promise in Next.js 16.
 */
export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/auth/verify-email">) {
  const { token } = await searchParams;

  // A repeated `?token=a&token=b` arrives as an array. Ambiguous input for a
  // single-use credential - treat it as absent rather than picking one, exactly
  // as the signup route does with `?invitation=`.
  const singleToken = typeof token === "string" ? token : null;

  return (
    <AuthShell>
      <VerifyEmailScreen token={singleToken} />
    </AuthShell>
  );
}
