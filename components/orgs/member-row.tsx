"use client";

import { Loader2, MoreHorizontal, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RoleBadge } from "@/components/orgs/role-badge";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import type { AssignableRole, Member } from "@/lib/api-types";

export interface MemberRowProps {
  member: Member;
  isSelf: boolean;
  /** Viewer is OWNER or ADMIN — may remove people. */
  canManage: boolean;
  /** Viewer is OWNER — may change roles, and may remove another owner. */
  isOwner: boolean;
  busy: boolean;
  onChangeRole: (membershipId: string, role: AssignableRole) => void;
  onRemove: (member: Member) => void;
}

/**
 * One person in the member list.
 *
 * The action menu mirrors the backend's rules rather than offering everything
 * and letting the server refuse:
 *
 * - **Roles are OWNER-only to change**, and OWNER is never assignable — there is
 *   no ownership-transfer endpoint, so an owner's role has no menu at all.
 * - **An ADMIN cannot remove an OWNER** (403), so that item is absent for them.
 * - Removing *yourself* is allowed and is how someone leaves an organization, so
 *   it is labelled as leaving rather than as removing.
 *
 * The last-owner rule is deliberately *not* mirrored here. It depends on how
 * many owners exist, which this row can't see, and the backend's 400 already
 * carries the exact sentence worth showing.
 */
export function MemberRow({
  member,
  isSelf,
  canManage,
  isOwner,
  busy,
  onChangeRole,
  onRemove,
}: MemberRowProps) {
  const isTargetOwner = member.role === "OWNER";
  const canChangeRole = isOwner && !isTargetOwner;
  const canRemove = canManage && (!isTargetOwner || isOwner);
  const hasActions = canChangeRole || canRemove;

  const displayName = member.user.name ?? member.user.email;

  return (
    <li className="flex items-center gap-3.5 px-4 py-4 sm:px-5">
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-foreground"
        aria-hidden
      >
        {member.user.name ? (
          member.user.name.trim().charAt(0).toUpperCase()
        ) : (
          <UserRound className="size-4 text-muted-foreground" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-medium text-foreground">
          <span className="[overflow-wrap:anywhere]">{displayName}</span>
          {isSelf ? (
            <span className="text-xs font-normal text-muted-foreground">
              (you)
            </span>
          ) : null}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {member.user.name ? `${member.user.email} · ` : null}
          <span title={absoluteTime(member.createdAt)}>
            joined {relativeTime(member.createdAt)}
          </span>
        </p>
      </div>

      <RoleBadge role={member.role} />

      {hasActions ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60"
            disabled={busy}
            // Rows are otherwise identical to a screen reader — the name says
            // whose menu this is.
            aria-label={`Manage ${displayName}`}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <MoreHorizontal className="size-4" aria-hidden />
            )}
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            {canChangeRole ? (
              member.role === "MEMBER" ? (
                <DropdownMenuItem
                  onSelect={() => onChangeRole(member.id, "ADMIN")}
                >
                  Make admin
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onSelect={() => onChangeRole(member.id, "MEMBER")}
                >
                  Make member
                </DropdownMenuItem>
              )
            ) : null}

            {canChangeRole && canRemove ? <DropdownMenuSeparator /> : null}

            {canRemove ? (
              <DropdownMenuItem
                onSelect={() => onRemove(member)}
                className="text-destructive data-highlighted:bg-destructive-subtle"
              >
                {isSelf ? "Leave organization" : "Remove from organization"}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        // Keeps every row the same width so the role badges stay in a column.
        <span className="size-9 shrink-0" aria-hidden />
      )}
    </li>
  );
}
