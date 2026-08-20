"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyField } from "@/components/ui/copy-field";
import { RoleBadge } from "@/components/orgs/role-badge";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import { inviteLink } from "@/lib/invite-link";
import type { OrgInvitation } from "@/lib/api-types";

export interface InvitationRowProps {
  invitation: OrgInvitation;
  busy: boolean;
  onWithdraw: (invitationId: string) => void;
}

/**
 * One outstanding invitation.
 *
 * Two decisions worth keeping:
 *
 * **A lapsed invitation shows no copy field.** The backend deliberately keeps
 * expired rows in this list rather than hiding them, because "invited weeks ago
 * and it timed out" is exactly the row an admin needs to act on. But the link on
 * an expired row no longer redeems - offering it to copy would hand someone a
 * dead credential that fails only once the recipient has already clicked it. The
 * row says what happened and points at the fix instead.
 *
 * **Withdraw has no confirmation.** It is undone by inviting the same address
 * again, which mints a fresh link; `AlertDialog` is reserved for things that
 * can't be undone, so that people don't learn to click through it.
 */
export function InvitationRow({
  invitation,
  busy,
  onWithdraw,
}: InvitationRowProps) {
  const inviter = invitation.invitedBy.name ?? invitation.invitedBy.email;

  return (
    <li className="px-1 py-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-foreground [overflow-wrap:anywhere]">
              {invitation.email}
            </span>
            <RoleBadge role={invitation.role} />
            {invitation.expired ? (
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Expired
              </span>
            ) : null}
          </div>

          <p className="mt-0.5 text-sm text-muted-foreground">
            <span title={absoluteTime(invitation.createdAt)}>
              Invited {relativeTime(invitation.createdAt)}
            </span>
            {" by "}
            <span className="[overflow-wrap:anywhere]">{inviter}</span>
            {" · "}
            <span title={absoluteTime(invitation.expiresAt)}>
              {invitation.expired
                ? `expired ${relativeTime(invitation.expiresAt)}`
                : `expires ${relativeTime(invitation.expiresAt)}`}
            </span>
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-destructive hover:bg-destructive-subtle"
          disabled={busy}
          onClick={() => onWithdraw(invitation.id)}
          // Rows differ only by address to a screen reader.
          aria-label={`Withdraw invitation for ${invitation.email}`}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : null}
          Withdraw
        </Button>
      </div>

      {invitation.expired ? (
        <p className="mt-2 text-sm text-muted-foreground">
          The link stopped working, so it can&rsquo;t be passed on any more.
          Withdraw it and invite the same address again to get a fresh one.
        </p>
      ) : (
        // The link stays retrievable here, so losing the just-invited panel
        // doesn't strand an invitation nobody can send.
        <div className="mt-3">
          <CopyField
            value={inviteLink(invitation.token)}
            label={`Copy invite link for ${invitation.email}`}
          />
        </div>
      )}
    </li>
  );
}
