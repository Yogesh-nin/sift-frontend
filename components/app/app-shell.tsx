import * as React from "react";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { AccountMenu } from "@/components/account/account-menu";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";
import { OrgSwitcher } from "@/components/orgs/org-switcher";
import { OrgRail } from "@/components/orgs/org-rail";

/**
 * The workspace frame: brand top bar, left icon rail, content region.
 *
 * **Nothing here scrolls the window.** The shell is pinned to the viewport and
 * each region scrolls independently, which is the structural difference between
 * a workspace and a website — the navigation must not travel away when you read
 * something long. `min-h-0` on the flex children is what actually allows that;
 * without it a flex child refuses to shrink below its content and the whole page
 * scrolls instead.
 *
 * There is deliberately **no global search box** in the top bar, iconic as that
 * is in this form, and it stayed absent when search shipped. A box up here sits
 * beside the organization switcher, which makes it look like it searches across
 * organizations — and it cannot: every search names one org, because the backend
 * scopes the vector query to it. Search is a rail destination with a screen of
 * its own instead, which is also the honest shape for the results, since they are
 * passages that need room rather than a dropdown of titles. The title filter in
 * the document list pane stays where it is, scoped to what it can actually search.
 *
 * `orgId` is optional because two kinds of screen live in here — account-level
 * ones like `/orgs` itself, which belong to no organization, and org-scoped ones,
 * which name theirs in the URL. The rail and switcher only appear for the second
 * kind; there is nothing to navigate within on the first.
 *
 * Stays a Server Component. Everything needing the browser — the rail's active
 * state, the switcher, the account menu, the banner — is a client island.
 */
export function AppShell({
  orgId,
  children,
}: {
  orgId?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <header className="flex h-12 shrink-0 items-center gap-3 bg-rail px-3 text-rail-foreground">
        <Link
          href="/orgs"
          className="shrink-0 rounded-md px-1 py-1 focus-visible:outline-rail-foreground"
        >
          <Wordmark />
        </Link>

        {orgId ? <OrgSwitcher currentOrgId={orgId} /> : null}

        <div className="ml-auto shrink-0">
          <AccountMenu />
        </div>
      </header>

      <EmailVerificationBanner />

      {/*
        Column on phones, row from `sm`. The rail sets itself `order-last` and
        goes full-width at that size, so this direction switch is what turns it
        into a bottom bar instead of a squeezed sibling column.
      */}
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        {orgId ? <OrgRail orgId={orgId} /> : null}

        {/*
          `min-w-0` alongside `min-h-0`: the content region holds panes with long
          unbroken strings (document titles, emails), and without it those force
          the region wider than the viewport and reintroduce a horizontal scroll
          on the whole shell.
        */}
        <div className="flex min-h-0 min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

/**
 * The raised content layer — a white surface on the gray canvas, owning its own
 * scrollbar so the rail and top bar never travel.
 *
 * Every route renders into one of these. It is not applied by `AppShell` itself
 * because the documents route puts a second pane *beside* the content, and a
 * surface imposed by the parent would wrap both of them into one.
 */
export function ContentSurface({
  children,
  width = "default",
}: {
  children: React.ReactNode;
  /** `prose` holds a reading measure; `default` fills the pane. */
  width?: "default" | "prose";
}) {
  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-card">
      {/*
        Left-aligned, not centred. Content in this shell is read against the
        rail; centring a capped measure inside a wide pane opens a dead gutter
        between the navigation and the first word, which is the single most
        common way a rail layout ends up looking broken.
      */}
      <div
        className={
          width === "prose"
            ? "w-full max-w-[68ch] px-8 py-6"
            : "w-full max-w-4xl px-8 py-6"
        }
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Page title, optional count, and the page's primary action.
 *
 * Fluent puts the count *beside* the title rather than under it, and keeps the
 * primary action on the same line — the density is the point of the form, and a
 * stacked three-row header undoes it.
 */
export function PageHeading({
  title,
  meta,
  action,
  children,
}: {
  title: string;
  /** A count or stamp, rendered beside the title. */
  meta?: React.ReactNode;
  /** Primary action for the page. */
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h1 className="text-title-1 min-w-0 wrap-anywhere text-foreground">
            {title}
          </h1>
          {meta ? (
            <span className="text-caption shrink-0 text-muted-foreground">
              {meta}
            </span>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      {children ? (
        <p className="mt-2 max-w-[70ch] text-muted-foreground">{children}</p>
      ) : null}
    </header>
  );
}
