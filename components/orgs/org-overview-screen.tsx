"use client";

import Link from "next/link";
import { ArrowRight, Settings, Users } from "lucide-react";
import { PageHeading } from "@/components/app/app-shell";
import { RoleBadge } from "@/components/orgs/role-badge";
import { useOrgMembers } from "@/lib/hooks/use-org-members";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";

/**
 * `/orgs/[orgId]` — where switching organizations lands.
 *
 * Deliberately thin. Documents, search, and chat are M2–M5 on the backend and
 * have no endpoints, so this shows what genuinely exists and names what doesn't
 * rather than laying out a grid of dead tiles.
 */
export function OrgOverviewScreen({ orgId }: { orgId: string }) {
  const { membership, role, canManageMembers } = useOrgMembership(orgId);
  const { data: members } = useOrgMembers(orgId);

  return (
    <>
      <PageHeading title={membership?.org.name ?? "Organization"}>
        {role ? (
          <>
            You&rsquo;re a <RoleBadge role={role} /> here. Roles are per
            organization — this one says nothing about what you can do in any
            other.
          </>
        ) : null}
      </PageHeading>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href={`/orgs/${orgId}/members`}
          className="group rounded-xl border border-border bg-card p-5 hover:border-control"
        >
          <span className="flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Users className="size-4" aria-hidden />
          </span>
          <h2 className="mt-4 flex items-center gap-1.5 font-medium text-foreground">
            Members
            <ArrowRight
              className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {members
              ? `${members.length} ${members.length === 1 ? "person" : "people"} in this organization.`
              : "Who belongs to this organization, and what they can do."}
          </p>
        </Link>

        {canManageMembers ? (
          <Link
            href={`/orgs/${orgId}/settings`}
            className="group rounded-xl border border-border bg-card p-5 hover:border-control"
          >
            <span className="flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Settings className="size-4" aria-hidden />
            </span>
            <h2 className="mt-4 flex items-center gap-1.5 font-medium text-foreground">
              Settings
              <ArrowRight
                className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Rename this organization.
            </p>
          </Link>
        ) : null}
      </div>

      <p className="mt-8 max-w-prose text-sm leading-relaxed text-muted-foreground">
        Documents, search, and the chat copilot aren&rsquo;t built yet — they
        arrive with the next backend milestones and will appear here as sections
        of this organization.
      </p>
    </>
  );
}
