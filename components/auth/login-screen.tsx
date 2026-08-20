"use client";

import { Alert } from "@/components/ui/alert";
import { AuthFooterLink, AuthHeading } from "./auth-shell";
import { AuthDivider } from "./auth-divider";
import { GoogleButton } from "./google-button";
import { LoginFooter, LoginForm } from "./login-form";
import { useLoginForm } from "@/lib/hooks/use-login-form";
import type { AuthErrorMessage } from "@/lib/auth-errors";

export function LoginScreen({
  notice,
  nextPath,
}: {
  notice?: AuthErrorMessage | null;
  nextPath?: string | null;
}) {
  const model = useLoginForm(nextPath);

  return (
    <>
      <AuthHeading title="Sign in">
        Pick up where your team&rsquo;s knowledge left off.
      </AuthHeading>

  
      {notice && !model.error ? (
        <Alert title={notice.title} className="mb-6">
          {notice.detail}
        </Alert>
      ) : null}

      <GoogleButton label="Continue with Google" />
      <AuthDivider />

      <LoginForm model={model} />

      <AuthFooterLink>
        <LoginFooter />
      </AuthFooterLink>
    </>
  );
}
