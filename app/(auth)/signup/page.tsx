import type { Metadata } from "next";
import { SignupScreen } from "@/components/auth/signup-screen";

export const metadata: Metadata = {
  title: "Create your account · Sift",
  description: "Create a Sift account and start a knowledge base for your team.",
};

/**
 * One route, two signup paths — chosen by the presence of `?invitation=`.
 *
 * The token is read here rather than in a client hook so the mode is settled
 * before the form mounts (no flash of the wrong fields, no Suspense boundary).
 * `searchParams` is a Promise in Next.js 16.
 */
export default async function SignupPage({
  searchParams,
}: PageProps<"/signup">) {
  const { invitation } = await searchParams;

  // A repeated `?invitation=a&invitation=b` arrives as an array. Ambiguous input
  // for a single-use credential — treat it as absent rather than picking one.
  const invitationToken = typeof invitation === "string" ? invitation : null;

  return <SignupScreen invitationToken={invitationToken} />;
}
