"use client";

import { AuthFooterLink, AuthHeading } from "./auth-shell";
import { AuthDivider } from "./auth-divider";
import { GoogleButton } from "./google-button";
import { SignupFooter, SignupForm } from "./signup-form";
import { useSignupForm } from "@/lib/hooks/use-signup-form";

/**
 * Composition root for /signup, in either mode.
 *
 * `invitationToken` is read from the query string by the route (a Server
 * Component) and passed down, rather than pulled from `useSearchParams` here -
 * that keeps this component free of a Suspense boundary and makes the input
 * visible in the tree instead of ambient.
 */
export function SignupScreen({
  invitationToken,
}: {
  invitationToken: string | null;
}) {
  const model = useSignupForm(invitationToken);

  return (
    <>
      <AuthHeading
        title={model.mode === "join-org" ? "Accept your invitation" : "Create your account"}
      >
        {model.mode === "join-org"
          ? "Set up your account to join your team's knowledge base."
          : "Start a knowledge base your whole team can ask questions of."}
      </AuthHeading>

      {/* Google is offered only when founding an organization. The OAuth callback
          is a redirect with no body, so it cannot carry an invitation token - an
          invited person using it founds an org of their own and leaves the
          invitation pending. The backend now has a recovery path for exactly this
          (`GET /orgs/invitations/mine` → accept by id), but *this frontend has no
          screen for it yet*, so the door still opens onto a dead end. Show the
          button once that screen exists, not before. */}
      {model.mode === "create-org" ? (
        <>
          <GoogleButton label="Continue with Google" />
          <AuthDivider />
        </>
      ) : null}

      <SignupForm model={model} />

      <AuthFooterLink>
        <SignupFooter />
      </AuthFooterLink>
    </>
  );
}
