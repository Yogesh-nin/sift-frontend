"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  Home,
  MessageSquare,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";

/**
 * The left rail - the app's primary navigation.
 *
 * Icon over label, stacked vertically, with the active item marked by a filled
 * pill *and* a brand bar on the leading edge. Both, not one: the bar alone is a
 * 3px colour cue, and colour is never allowed to be the sole carrier of state.
 *
 * Only sections that exist are listed - no greyed-out item ever stands in for
 * something unbuilt, because a disabled tab is a promise and this navigation
 * shouldn't make promises on the backend's behalf. Search joined the rail when
 * its endpoint shipped, and Chat when M5 did.
 *
 * Chat sits directly after Search because they are the two ways of asking the
 * same corpus a question: search returns the passages, chat returns an answer
 * drawn from them. Ordering them together is the honest description of the
 * choice, and it is the choice someone actually makes.
 *
 * Settings is hidden from MEMBERs because `PATCH /orgs/:orgId` is OWNER/ADMIN
 * only, so the screen behind it would be a form that always fails. Hiding it is
 * a courtesy; the backend still refuses the request if someone types the URL.
 * Documents deliberately has no such gate: every member may read and write them.
 *
 * On narrow viewports the rail becomes a horizontal strip along the bottom -
 * the standard answer for this form, and the reason it is `flex-row` there: a
 * 68px column costs a fifth of a phone's width to navigation that is used once
 * per visit.
 */
interface RailItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Overview is the prefix of every other route, so it must match exactly. */
  exact: boolean;
}

export function OrgRail({ orgId }: { orgId: string }) {
  const pathname = usePathname();
  const { canManageMembers } = useOrgMembership(orgId);

  const base = `/orgs/${orgId}`;
  const items: RailItem[] = [
    { href: base, label: "Home", Icon: Home, exact: true },
    {
      href: `${base}/documents`,
      label: "Documents",
      Icon: FileText,
      exact: false,
    },
    { href: `${base}/search`, label: "Search", Icon: Search, exact: false },
    {
      href: `${base}/chat`,
      label: "Chat",
      Icon: MessageSquare,
      exact: false,
    },
    { href: `${base}/members`, label: "Members", Icon: Users, exact: false },
    ...(canManageMembers
      ? [
          {
            href: `${base}/settings`,
            label: "Settings",
            Icon: Settings,
            exact: false,
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label="Organization sections"
      className={cn(
        "shrink-0 border-border bg-surface-2",
        // Bottom strip on phones, column on everything else.
        "order-last flex w-full flex-row justify-around border-t",
        "sm:order-none sm:w-[68px] sm:flex-col sm:justify-start sm:border-t-0 sm:border-r",
      )}
    >
      {items.map(({ href, label, Icon, exact }) => {
        const active = exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-colors sm:flex-none sm:py-3",
              active
                ? "text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {active ? (
              // The leading-edge bar: top on the phone strip, left on the rail.
              <span
                aria-hidden
                className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary sm:inset-x-auto sm:inset-y-2 sm:left-0 sm:h-auto sm:w-0.5"
              />
            ) : null}
            <Icon
              className="size-5"
              // Fluent fills the active glyph and outlines the rest. lucide has no
              // filled pair, so weight carries it instead - still a non-colour cue.
              strokeWidth={active ? 2.4 : 1.75}
              aria-hidden
            />
            <span
              className={cn(
                "text-[0.7857rem] leading-none",
                active && "font-semibold",
              )}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
