"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";

/**
 * Keeps an org-scoped screen from rendering for someone who isn't in that org.
 *
 * **This is not security.** `OrgMembershipGuard` on the backend re-checks
 * membership against the database on every single request and answers 403, and
 * that is the check that counts. This exists so the person who followed a stale
 * link sees "choose an organization" instead of a shell full of empty panels and
 * a scattering of failed requests.
 *
 * `undefined` from `isMember` means `/auth/me` hasn't answered yet and is
 * deliberately *not* treated as "not a member" — bouncing on unknown would eject
 * legitimate members on every cold load.
 */
export function OrgMembershipGate({
  orgId,
  children,
}: {
  orgId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isMember, isPending } = useOrgMembership(orgId);

  useEffect(() => {
    // Same destination the global 403 handler uses, for the same reason: /orgs
    // is where you can pick one you're actually in.
    if (isMember === false) router.replace("/orgs");
  }, [isMember, router]);

  if (isPending) {
    return (
      <p
        className="flex items-center gap-2 py-10 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading…
      </p>
    );
  }

  // Render nothing while the redirect above is in flight, rather than flashing
  // a screen the user has no business seeing.
  if (isMember === false) return null;

  return <>{children}</>;
}
