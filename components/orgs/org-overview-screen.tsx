"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeading } from "@/components/app/app-shell";
import { RoleBadge } from "@/components/orgs/role-badge";
import { useOrgDetail } from "@/lib/hooks/use-documents";
import { useOrgMembers } from "@/lib/hooks/use-org-members";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";

/**
 * `/orgs/[orgId]` - where switching organizations lands.
 *
 * Deliberately thin: a table of contents for the organization, listing only what
 * is actually built. It grew rows as the backend shipped Search (M4) and Chat
 * (M5) rather than starting as a grid of dead tiles.
 *
 * The sections are ruled rows, not tiles. A grid of same-size cards carrying an
 * icon, a heading and a line of text is the dashboard default, and it makes three
 * things of very different weight look identical - this organization's entire
 * body of writing sits next to a screen that renames it. Rows put the count in a
 * mono spine, which is the real difference between them and is also how the
 * document list reads one level down.
 */
export function OrgOverviewScreen({ orgId }: { orgId: string }) {
  const { membership, role, canManageMembers } = useOrgMembership(orgId);
  const { data: members } = useOrgMembers(orgId);
  // `documentCount` can't be derived from the document list - it is keyset
  // paginated, so a client only ever holds one page. Hence the dedicated endpoint.
  const { data: orgDetail } = useOrgDetail(orgId);
  const documentCount = orgDetail?.documentCount;

  return (
    <>
      <PageHeading title={membership?.org.name ?? "Organization"}>
        {role ? (
          <>
            You&rsquo;re a <RoleBadge role={role} /> here. Roles are per
            organization - this one says nothing about what you can do in any
            other.
          </>
        ) : null}
      </PageHeading>

      <ul className="ledger-rows">
        <SectionRow
          href={`/orgs/${orgId}/documents`}
          count={
            documentCount === undefined
              ? undefined
              : `${documentCount.toLocaleString("en")} ${documentCount === 1 ? "document" : "documents"}`
          }
          label="Documents"
          description={
            documentCount === 0
              ? "Nothing written yet - add the first one."
              : "Shared knowledge, written in Markdown and readable by everyone here."
          }
        />

        {/*
          Search and Chat carry no count on purpose, and the layout below is
          built for that: neither is a quantity of anything, and inventing one
          ("0 searches") would put a figure in the spine that means nothing.
        */}
        <SectionRow
          href={`/orgs/${orgId}/search`}
          label="Search"
          description="Find passages by meaning, not by exact wording."
        />

        <SectionRow
          href={`/orgs/${orgId}/chat`}
          label="Chat"
          description="Ask a question and get an answer drawn from these documents, with its sources."
        />

        <SectionRow
          href={`/orgs/${orgId}/members`}
          count={
            members
              ? `${members.length.toLocaleString("en")} ${members.length === 1 ? "person" : "people"}`
              : undefined
          }
          label="Members"
          description="Who belongs to this organization, and what they can do."
        />

        {canManageMembers ? (
          <SectionRow
            href={`/orgs/${orgId}/settings`}
            label="Settings"
            description="Rename this organization."
          />
        ) : null}
      </ul>

    </>
  );
}

/**
 * One section of the organization, as a line in a table of contents.
 *
 * The count is set right, against the rule's end, the way a folio number is -
 * *not* in the left spine the document list uses. That difference is deliberate:
 * a left spine only works when every row has something to put in it, and two of
 * these three have nothing to count. Ranging the figures right lets a row without
 * one simply end early, instead of opening a blank gutter in front of its label
 * and making the whole list look mis-indented.
 */
function SectionRow({
  href,
  count,
  label,
  description,
}: {
  href: string;
  count?: string;
  label: string;
  description: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group -mx-3 flex items-baseline gap-6 rounded-md px-3 py-5 transition-colors hover:bg-primary-subtle"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            {label}
            <ArrowRight
              className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
          <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">
            {description}
          </span>
        </span>

        {count ? (
          <span className="shrink-0 font-mono text-xs tracking-wide text-muted-foreground uppercase transition-colors group-hover:text-primary">
            {count}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
