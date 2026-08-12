import * as React from "react";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { AccountMenu } from "@/components/account/account-menu";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";
import { OrgSwitcher } from "@/components/orgs/org-switcher";

/**
 * Chrome for every signed-in screen: header, the confirm-your-email banner, and
 * a centred content column.
 *
 * `orgId` is optional because two kinds of screen live in here — account-level
 * ones like `/orgs` itself, which belong to no organization, and org-scoped ones,
 * which name theirs in the URL. The switcher only appears for the second kind,
 * since there is nothing to switch *from* on the first.
 *
 * Stays a Server Component. Everything that needs the browser — the switcher, the
 * account menu, the banner — is a client island, so the page around them is not
 * dragged client-side to render a header.
 */
export function AppShell({
  orgId,
  nav,
  children,
}: {
  orgId?: string;
  /** Full-bleed row under the banner — the org's section tabs. */
  nav?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-6 py-3">
          <Link href="/orgs" className="shrink-0 rounded-md">
            <Wordmark />
          </Link>

          {orgId ? (
            <>
              <span
                className="text-lg leading-none text-border select-none"
                aria-hidden
              >
                /
              </span>
              <OrgSwitcher currentOrgId={orgId} />
            </>
          ) : null}

          <div className="ml-auto shrink-0">
            <AccountMenu />
          </div>
        </div>
      </header>

      <EmailVerificationBanner />

      {nav}

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {children}
      </main>
    </div>
  );
}

/** Page title and supporting line, consistent across the signed-in screens. */
export function PageHeading({
  title,
  action,
  children,
}: {
  title: string;
  /** Primary action for the page, aligned with the title on wide viewports. */
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {children ? (
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">
            {children}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
