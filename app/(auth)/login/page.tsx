import type { Metadata } from "next";
import { LoginScreen } from "@/components/auth/login-screen";
import { oauthNotice } from "@/lib/auth-errors";
import { safeInternalPath } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in · Sift",
  description: "Sign in to your team's knowledge base.",
};

/**
 * `searchParams` is a Promise in Next.js 16.
 *
 * Two parameters are read and no others. Neither is ever rendered as text, so the
 * query string still can't be used to put arbitrary words on a login page:
 *
 *   `error` an OAuth failure flag from `/auth/callback`, matched against one
 *           known value and otherwise ignored
 *   `next`  where to go after signing in — set by `/invite/[token]` for someone
 *           who already has an account. Passed through `safeInternalPath`,
 *           because an unchecked redirect target from a query string is an open
 *           redirect, and a login page is the worst place to have one.
 */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;

  return (
    <LoginScreen notice={oauthNotice(error)} nextPath={safeInternalPath(next)} />
  );
}
