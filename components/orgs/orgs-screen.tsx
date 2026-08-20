"use client";

import Link from "next/link";
import { Building2, ChevronRight, Loader2, MailQuestion, Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/app/app-shell";
import { RoleBadge } from "@/components/orgs/role-badge";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import { useOrgsScreen } from "@/lib/hooks/use-orgs-screen";

/**
 * `/orgs` - the org switcher, and the first screen after signing in.
 *
 * It replaced `OrgLandingStub`, which dumped `GET /auth/me` on the page. Two
 * things it now does that the stub couldn't: it lists invitations waiting for
 * this address, and when those can't be listed because the address isn't
 * confirmed, it says so instead of showing an empty space.
 *
 * All behaviour is in `useOrgsScreen`; the only non-markup line is the hook call.
 */
export function OrgsScreen() {
  const model = useOrgsScreen();

  return (
    <>
      <PageHeading
        title="Organizations"
        action={
          <Button asChild>
            <Link href="/orgs/new">
              <Plus className="size-4" aria-hidden />
              New organization
            </Link>
          </Button>
        }
      >
        Everything in Sift belongs to an organization, and your role is set per
        organization - you can own one and be a member of another.
      </PageHeading>

      {/* Invitations first: they're the only thing here that expires. */}
      {model.verificationPending ? (
        <Alert tone="info" title="Invitations are hidden until you confirm your email" className="mb-8">
          If someone invited you to their organization, confirm your address
          using the link we emailed and it will appear here. Use the banner above
          to send yourself a new link.
        </Alert>
      ) : null}

      {model.invitations && model.invitations.length > 0 ? (
        <section className="mb-10" aria-labelledby="invitations-heading">
          <h2
            id="invitations-heading"
            className="mb-3 text-sm font-medium text-foreground"
          >
            Waiting for you
          </h2>

          {model.acceptError ? (
            <Alert
              title={model.acceptError.title}
              icon={model.acceptError.icon}
              className="mb-4"
            >
              {model.acceptError.detail}
            </Alert>
          ) : null}

          <ul className="space-y-3">
            {model.invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-col gap-4 rounded-xl border border-primary/30 bg-primary-subtle p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <MailQuestion
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-foreground [overflow-wrap:anywhere]">
                      {invitation.org.name}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      Invited by{" "}
                      {invitation.invitedBy.name ?? invitation.invitedBy.email} as{" "}
                      {invitation.role.toLowerCase()}
                      {" · "}
                      <span title={absoluteTime(invitation.expiresAt)}>
                        expires {relativeTime(invitation.expiresAt)}
                      </span>
                    </p>
                  </div>
                </div>

                <Button
                  className="shrink-0 self-start sm:self-auto"
                  onClick={() => model.accept(invitation)}
                  loading={model.acceptingId === invitation.id}
                  // Several rows can carry the same visible label, so the
                  // accessible one names the organization being joined.
                  aria-label={`Join ${invitation.org.name}`}
                >
                  Join
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {model.loadError ? (
        <Alert title="Couldn't load your organizations" className="mb-4">
          {model.loadError}
        </Alert>
      ) : null}

      <div className="border-y border-border">
        {model.loading ? (
          <p
            className="flex items-center gap-2 px-1 py-8 text-sm text-muted-foreground"
            role="status"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Loading your organizations…
          </p>
        ) : model.orgs && model.orgs.length > 0 ? (
          <ul className="divide-y divide-border">
            {model.orgs.map((org) => (
              <li key={org.id}>
                <Link
                  href={`/orgs/${org.id}`}
                  className="flex items-center gap-3.5 px-1 py-4 transition-colors hover:bg-primary-subtle"
                >
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
                    aria-hidden
                  >
                    <Building2 className="size-4" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">
                      {org.name}
                    </span>
                    <span
                      className="mt-0.5 block text-xs text-muted-foreground"
                      title={absoluteTime(org.createdAt)}
                    >
                      Created {relativeTime(org.createdAt)}
                    </span>
                  </span>

                  <RoleBadge role={org.role} />
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          // Reachable in practice: signup creates an org, but an owner can be
          // removed from one, and a person can leave every org they joined.
          // Left-aligned like every other empty state in the product: a centred
          // block inside a ruled list reads as a card that lost its border.
          <div className="px-1 py-12">
            <p className="text-display text-xl text-foreground">
              You&rsquo;re not in any organization yet
            </p>
            <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
              Create one to start a knowledge base, or ask a colleague to invite
              you to theirs.
            </p>
            <Button asChild className="mt-6">
              <Link href="/orgs/new">
                <Plus className="size-4" aria-hidden />
                New organization
              </Link>
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
