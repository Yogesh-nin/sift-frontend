"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrandLoader } from "@/components/brand/brand-loader";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";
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

  if (isPending) return <BrandLoader label="Loading organization…" />;

  // Render nothing while the redirect above is in flight, rather than flashing
  // a screen the user has no business seeing.
  if (isMember === false) return null;

  return <>{children}</>;
}
