"use client";

import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthFooterLink, AuthHeading } from "@/components/auth/auth-shell";
import { useVerifyEmail } from "@/lib/hooks/use-verify-email";
import { POST_AUTH_DESTINATION } from "@/lib/hooks/use-establish-session";

/**
 * Where the emailed confirmation link lands.
 *
 * Four states, and the fourth is the one worth spelling out: someone can arrive
 * here with no token at all, by typing the path or by a mail client mangling the
 * URL. That isn't an error to apologise for — it's a page with nothing to do,
 * and it says so.
 *
 * All behaviour is in `useVerifyEmail`; the only non-markup line is the hook call.
 */
export function VerifyEmailScreen({ token }: { token: string | null }) {
  const model = useVerifyEmail(token);

  if (model.status === "verifying") {
    return (
      <>
        <AuthHeading title="Confirming your email">
          One moment — checking the link you followed.
        </AuthHeading>
        <p
          className="flex items-center gap-2 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Confirming…
        </p>
      </>
    );
  }

  if (model.status === "verified") {
    return (
      <>
        <div className="mb-8">
          <span className="mb-4 inline-flex size-11 items-center justify-center rounded-full bg-primary-subtle">
            <CheckCircle2 className="size-6 text-primary" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Email confirmed
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {model.email ? (
              <>
                <span className="font-medium text-foreground [overflow-wrap:anywhere]">
                  {model.email}
                </span>{" "}
                is confirmed. You can now be added to organizations that invite
                this address.
              </>
            ) : (
              "Your address is confirmed. You can now be added to organizations that invite it."
            )}
          </p>
        </div>

        {/* The link is routinely opened on a different device from the one
            holding the session, so "continue" and "sign in" are genuinely
            different destinations rather than a styling choice. */}
        <Button asChild block>
          <Link href={model.signedIn ? POST_AUTH_DESTINATION : "/login"}>
            {model.signedIn ? "Continue to your organizations" : "Sign in"}
          </Link>
        </Button>
      </>
    );
  }

  if (model.status === "failed") {
    return (
      <>
        <AuthHeading title="We couldn't confirm that link" />

        {model.error ? (
          <Alert title={model.error.title} icon={model.error.icon}>
            {model.error.detail}
          </Alert>
        ) : null}

        <Button asChild block className="mt-6">
          <Link href={model.signedIn ? POST_AUTH_DESTINATION : "/login"}>
            {model.signedIn ? "Back to your organizations" : "Sign in"}
          </Link>
        </Button>

        <AuthFooterLink>
          Signed in, you can ask for a fresh link from the banner at the top of
          any page.
        </AuthFooterLink>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Nothing to confirm here">
        This page needs the link from your confirmation email — the whole link,
        including everything after the question mark.
      </AuthHeading>

      <Button asChild block>
        <Link href={model.signedIn ? POST_AUTH_DESTINATION : "/login"}>
          {model.signedIn ? "Back to your organizations" : "Sign in"}
        </Link>
      </Button>
    </>
  );
}
