"use client";

import Link from "next/link";
import { Building2, ChevronsUpDown, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheck,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RoleBadge } from "@/components/orgs/role-badge";
import { useMyOrgs } from "@/lib/hooks/use-my-orgs";

/**
 * Switching organizations, as a **navigation**.
 *
 * Every item is a `<Link>` to `/orgs/<id>` rather than a click handler that
 * mutates some ambient "current org". That is the whole architecture in one
 * component: the org lives in the URL because the backend takes `:orgId` per
 * request and re-verifies it, so a refresh that lost frontend state would
 * otherwise lose which org you were in.
 *
 * Switching lands on the org's overview rather than the equivalent sub-page,
 * even from `/members`. Carrying the tail across looks helpful and isn't — half
 * the paths worth carrying will contain a document or session id that belongs to
 * the org being left, and a 404 is a worse welcome than a home page.
 */
export function OrgSwitcher({ currentOrgId }: { currentOrgId: string }) {
  const { data: orgs, isPending } = useMyOrgs();

  const current = orgs?.find((org) => org.id === currentOrgId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-foreground hover:bg-muted">
        <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">
          {current?.name ?? (isPending ? "Loading…" : "Organization")}
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent className="max-w-[min(20rem,calc(100vw-2rem))]">
        <DropdownMenuLabel>Your organizations</DropdownMenuLabel>

        {orgs?.map((org) => {
          const isCurrent = org.id === currentOrgId;
          return (
            <DropdownMenuItem key={org.id} asChild>
              <Link
                href={`/orgs/${org.id}`}
                aria-current={isCurrent ? "true" : undefined}
              >
                <DropdownMenuCheck checked={isCurrent} />
                <span className="min-w-0 flex-1 truncate">{org.name}</span>
                <RoleBadge role={org.role} />
              </Link>
            </DropdownMenuItem>
          );
        })}

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/orgs/new">
            <span className="flex w-4 shrink-0 justify-center" aria-hidden>
              <Plus className="size-4 text-muted-foreground" />
            </span>
            Create organization
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/orgs">
            <span className="w-4 shrink-0" aria-hidden />
            See all organizations
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
