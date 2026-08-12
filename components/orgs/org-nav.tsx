"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";

/**
 * Section tabs inside an organization.
 *
 * Only sections that exist are listed. Documents, search, and chat are M2–M5 in
 * the backend roadmap and have no endpoints yet, so there are no disabled tabs
 * for them here — a greyed-out tab is a promise, and this navigation shouldn't
 * make promises on the backend's behalf.
 *
 * Settings is hidden from MEMBERs because `PATCH /orgs/:orgId` is OWNER/ADMIN
 * only, so the screen behind it would be a form that always fails. Hiding it is
 * a courtesy; the backend still refuses the request if someone types the URL.
 */
export function OrgNav({ orgId }: { orgId: string }) {
  const pathname = usePathname();
  const { canManageMembers } = useOrgMembership(orgId);

  const base = `/orgs/${orgId}`;
  const tabs = [
    { href: base, label: "Overview" },
    { href: `${base}/members`, label: "Members" },
    ...(canManageMembers
      ? [{ href: `${base}/settings`, label: "Settings" }]
      : []),
  ];

  return (
    <nav
      aria-label="Organization sections"
      className="border-b border-border bg-card"
    >
      <ul className="mx-auto flex w-full max-w-5xl gap-1 overflow-x-auto px-4 sm:px-5">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-block whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
