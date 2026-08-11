import type { Metadata } from "next";
import { LoginScreen } from "@/components/auth/login-screen";
import { oauthNotice } from "@/lib/auth-errors";

export const metadata: Metadata = {
  title: "Sign in · Sift",
  description: "Sign in to your team's knowledge base.",
};

/**
 * `searchParams` is a Promise in Next.js 16. It carries only the OAuth failure
 * flag set by `/auth/callback` — anything else is ignored rather than rendered,
 * so the query string can't be used to put arbitrary text on a login page.
 */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return <LoginScreen notice={oauthNotice(error)} />;
}
