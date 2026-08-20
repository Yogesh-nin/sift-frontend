import type { Metadata } from "next";
import { LoginScreen } from "@/components/auth/login-screen";
import { oauthNotice } from "@/lib/auth-errors";
import { safeInternalPath } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in · Sift",
  description: "Sign in to your team's knowledge base.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;

  return (
    <LoginScreen notice={oauthNotice(error)} nextPath={safeInternalPath(next)} />
  );
}
