"use client";

import { MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useResendVerification } from "@/lib/hooks/use-resend-verification";

/**
 * "Confirm your email address" - shown across the signed-in app until they do.
 *
 * Not dismissible, and deliberately so. This isn't a nag about a nice-to-have:
 * until the address is proven, `GET /orgs/invitations/mine` answers 403, so an
 * invited colleague who signed up through Google simply cannot find the
 * invitation waiting for them. The banner is the only place that explains why.
 *
 * It renders nothing while `/auth/me` is still loading rather than assuming the
 * worse case - a banner that flashes on every page load for confirmed users
 * would be worse than one that appears a moment late.
 */
export function EmailVerificationBanner() {
  const { data: user } = useCurrentUser();
  const model = useResendVerification();

  if (!user || user.emailVerified) return null;

  const waiting = model.cooldownSeconds > 0;

  return (
    <div
      // `region` with a name, not `alert`: it is present on every page rather
      // than arriving in response to an action, and an alert would re-announce
      // itself on each navigation.
      role="region"
      aria-label="Email confirmation"
      className="border-b border-border bg-primary-subtle"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2.5 text-sm text-foreground">
          <MailWarning className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            {model.error ? (
              <>
                <span className="font-medium">{model.error.title}.</span>{" "}
                {model.error.detail}
              </>
            ) : model.sent ? (
              <>
                <span className="font-medium">Link sent.</span> Check{" "}
                <span className="font-medium [overflow-wrap:anywhere]">
                  {user.email}
                </span>
                , including spam.
              </>
            ) : (
              <>
                Confirm{" "}
                <span className="font-medium [overflow-wrap:anywhere]">
                  {user.email}
                </span>{" "}
                to accept invitations sent to it.
              </>
            )}
          </span>
        </p>

        <Button
          variant="outline"
          size="sm"
          className="shrink-0 self-start sm:self-auto"
          onClick={model.resend}
          loading={model.sending}
          disabled={waiting}
        >
          {/* The countdown replaces the label rather than sitting beside it, so
              the reason the button is inert is the thing being read. */}
          {waiting ? `Resend in ${model.cooldownSeconds}s` : "Resend link"}
        </Button>
      </div>
    </div>
  );
}
