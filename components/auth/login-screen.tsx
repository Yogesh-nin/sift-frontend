"use client";

import { Alert } from "@/components/ui/alert";
import { AuthFooterLink, AuthHeading } from "./auth-shell";
import { AuthDivider } from "./auth-divider";
import { GoogleButton } from "./google-button";
import { LoginFooter, LoginForm } from "./login-form";
import { useLoginForm } from "@/lib/hooks/use-login-form";
import type { AuthErrorMessage } from "@/lib/auth-errors";

/**
 * Composition root for /login: connects the form model to the view and arranges
 * the pieces around it. The single non-markup line is the hook call — everything
 * it returns was decided in `use-login-form.ts`.
 *
 * Separate from `page.tsx` so the route can stay a Server Component and keep its
 * `metadata` export, which a `"use client"` module can't have.
 */
export function LoginScreen({
  notice,
  nextPath,
}: {
  /** A message from elsewhere — currently only a failed Google round trip. */
  notice?: AuthErrorMessage | null;
  /** Validated internal path to land on after signing in, if one was passed. */
  nextPath?: string | null;
}) {
  const model = useLoginForm(nextPath);

  return (
    <>
      <AuthHeading title="Sign in">
        Pick up where your team&rsquo;s knowledge left off.
      </AuthHeading>

      {/* Above the Google button, since that's what it's about. Suppressed once
          a submit of this form has its own failure to report, so the screen never
          shows two competing explanations. */}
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
