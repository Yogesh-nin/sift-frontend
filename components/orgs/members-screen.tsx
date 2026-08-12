"use client";

import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { CopyField } from "@/components/ui/copy-field";
import { PageHeading } from "@/components/app/app-shell";
import { InviteMemberForm } from "@/components/orgs/invite-member-form";
import { MemberRow } from "@/components/orgs/member-row";
import { RoleBadge } from "@/components/orgs/role-badge";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import { inviteLink } from "@/lib/invite-link";
import { useMembersScreen } from "@/lib/hooks/use-members-screen";

/**
 * `/orgs/[orgId]/members`.
 *
 * Visible to everyone in the organization — `GET /orgs/:orgId/members` is not
 * role-gated, and knowing who you work with isn't an admin privilege. What
 * changes with role is the *actions*: the invite form and the pending list are
 * OWNER/ADMIN only, and role changes are OWNER only.
 *
 * All behaviour is in `useMembersScreen` and `useInviteMemberForm`.
 */
export function MembersScreen({ orgId }: { orgId: string }) {
  const model = useMembersScreen(orgId);

  const removingSelf =
    model.removeTarget !== null &&
    model.removeTarget.id === model.ownMembershipId;

  return (
    <>
      <PageHeading title="Members">
        Roles apply to this organization only. Someone who is an admin here may
        be a plain member somewhere else.
      </PageHeading>

      {model.canManageMembers ? (
        <div className="mb-8">
          <InviteMemberForm orgId={orgId} />
        </div>
      ) : null}

      {model.actionError ? (
        <Alert
          title={model.actionError.title}
          icon={model.actionError.icon}
          className="mb-4"
        >
          {model.actionError.detail}
        </Alert>
      ) : null}

      {model.loadError ? (
        <Alert title="Couldn't load the member list" className="mb-4">
          {model.loadError}
        </Alert>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {model.loading ? (
          <p
            className="flex items-center gap-2 px-5 py-8 text-sm text-muted-foreground"
            role="status"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Loading members…
          </p>
        ) : model.members && model.members.length > 0 ? (
          <ul className="divide-y divide-border">
            {model.members.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isSelf={member.id === model.ownMembershipId}
                canManage={model.canManageMembers}
                isOwner={model.canAdministerOrg}
                busy={model.busyMembershipId === member.id}
                onChangeRole={model.changeRole}
                onRemove={model.askToRemove}
              />
            ))}
          </ul>
        ) : (
          // Only reachable if the list request succeeded and came back empty,
          // which shouldn't happen — the request was made by a member.
          <p className="px-5 py-8 text-sm text-muted-foreground">
            No members to show.
          </p>
        )}
      </div>

      {model.canManageMembers ? (
        <section className="mt-10" aria-labelledby="pending-heading">
          <h2
            id="pending-heading"
            className="mb-1 text-sm font-medium text-foreground"
          >
            Pending invitations
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Not yet accepted. There&rsquo;s no way to cancel or re-send one yet —
            an unaccepted invitation simply expires after seven days.
          </p>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {model.invitationsLoading ? (
              <p
                className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground"
                role="status"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Loading invitations…
              </p>
            ) : model.invitations && model.invitations.length > 0 ? (
              <ul className="divide-y divide-border">
                {model.invitations.map((invitation) => (
                  <li key={invitation.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-foreground [overflow-wrap:anywhere]">
                        {invitation.email}
                      </span>
                      <RoleBadge role={invitation.role} />
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      <span title={absoluteTime(invitation.createdAt)}>
                        Invited {relativeTime(invitation.createdAt)}
                      </span>
                      {" · "}
                      <span title={absoluteTime(invitation.expiresAt)}>
                        expires {relativeTime(invitation.expiresAt)}
                      </span>
                    </p>

                    {/* The link stays retrievable here, so losing the panel
                        above doesn't strand an invitation nobody can send. */}
                    <div className="mt-3">
                      <CopyField
                        value={inviteLink(invitation.token)}
                        label={`Copy invite link for ${invitation.email}`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted-foreground">
                No invitations are waiting to be accepted.
              </p>
            )}
          </div>
        </section>
      ) : null}

      <AlertDialog
        open={model.removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) model.cancelRemove();
        }}
        title={
          removingSelf ? "Leave this organization?" : "Remove this member?"
        }
        description={
          removingSelf
            ? "You'll lose access to everything in this organization. Getting back in needs a new invitation from someone who's still a member."
            : `${
                model.removeTarget?.user.name ?? model.removeTarget?.user.email
              } will lose access immediately. Adding them back needs a new invitation.`
        }
        confirmLabel={removingSelf ? "Leave organization" : "Remove member"}
        confirmVariant="destructive"
        onConfirm={model.confirmRemove}
        loading={model.removing}
      />
    </>
  );
}
