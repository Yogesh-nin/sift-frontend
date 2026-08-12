"use client";

import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthFooterLink, AuthHeading } from "@/components/auth/auth-shell";
import { useAcceptInvite } from "@/lib/hooks/use-accept-invite";

/**
 * `/invite/[token]` — the one link an invitation is handed out as.
 *
 * It has to work for two arrivals that look identical from the outside: someone
 * who already has a Sift account, and someone who doesn't. Splitting the link
 * into two (`/signup?invitation=` for one, an accept page for the other) would
 * make the *sender* guess which, and they don't know.
 *
 * The organization's name is deliberately absent, because there is no endpoint
 * that will reveal it before the token is redeemed — and adding one would let
 * anyone probe for organizations by guessing tokens. The copy says what is
 * actually known rather than inventing a name to fill the space.
 */
export function AcceptInviteScreen({ token }: { token: string }) {
  const model = useAcceptInvite(token);

  if (!model.signedIn) {
    return (
      <>
        <AuthHeading title="You've been invited to Sift">
          Sift is a shared knowledge base. Accepting adds you to the organization
          that invited you — create an account with the address the invitation
          was sent to, or sign in if you already have one.
        </AuthHeading>

        <div className="space-y-3">
          <Button asChild block size="lg">
            <Link href={model.signupHref}>Create an account</Link>
          </Button>
          <Button asChild block size="lg" variant="outline">
            <Link href={model.loginHref}>I already have an account</Link>
          </Button>
        </div>

        <AuthFooterLink>
          Invitations last seven days and work only for the address they were
          sent to.
        </AuthFooterLink>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Accept this invitation?">
        You&rsquo;ll join the organization that sent it, with the role they chose
        for you.
        {model.currentEmail ? (
          <>
            {" "}
            You&rsquo;re signed in as{" "}
            <span className="font-medium text-foreground [overflow-wrap:anywhere]">
              {model.currentEmail}
            </span>
            , and the invitation has to have been sent to that address.
          </>
        ) : null}
      </AuthHeading>

      {model.error ? (
        <Alert
          title={model.error.title}
          icon={model.error.icon}
          className="mb-6"
        >
          {model.error.detail}
        </Alert>
      ) : null}

      <Button block size="lg" onClick={model.accept} loading={model.accepting}>
        Accept invitation
      </Button>

      {model.wrongAccount ? (
        // Only offered once the server has actually refused. Before that it
        // would be an invitation to sign out of a session that is probably fine.
        <div className="mt-6 rounded-lg border border-border bg-muted p-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            If this invitation was sent to a different address, sign out and open
            the link again from the invitation.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={model.signOut}
            loading={model.signingOut}
          >
            Sign out
          </Button>
        </div>
      ) : null}
    </>
  );
}
