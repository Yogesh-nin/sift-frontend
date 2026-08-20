"use client";

import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { PageHeading } from "@/components/app/app-shell";
import { InvitationRow } from "@/components/orgs/invitation-row";
import { InviteMemberForm } from "@/components/orgs/invite-member-form";
import { MemberRow } from "@/components/orgs/member-row";
import { useMembersScreen } from "@/lib/hooks/use-members-screen";

/**
 * `/orgs/[orgId]/members`.
 *
 * Visible to everyone in the organization - `GET /orgs/:orgId/members` is not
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

      <div className="border-y border-border">
        {model.loading ? (
          <p
            className="flex items-center gap-2 px-1 py-8 text-sm text-muted-foreground"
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
          // which shouldn't happen - the request was made by a member.
          <p className="px-1 py-8 text-sm text-muted-foreground">
            No members to show.
          </p>
        )}
      </div>

      {model.canManageMembers ? (
        <section className="mt-10" aria-labelledby="pending-heading">
          <h2
            id="pending-heading"
            className="text-display mb-1.5 text-lg text-foreground"
          >
            Pending invitations
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Not yet accepted. Withdrawing one kills its link straight away.
            Lapsed invitations stay listed, because they&rsquo;re the ones worth
            sending again - there&rsquo;s no re-send, so invite the address anew
            for a fresh link.
          </p>

          {model.withdrawError ? (
            <Alert
              title={model.withdrawError.title}
              icon={model.withdrawError.icon}
              className="mb-3"
            >
              {model.withdrawError.detail}
            </Alert>
          ) : null}

          <div className="border-y border-border">
            {model.invitationsLoading ? (
              <p
                className="flex items-center gap-2 px-1 py-6 text-sm text-muted-foreground"
                role="status"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Loading invitations…
              </p>
            ) : model.invitations && model.invitations.length > 0 ? (
              <ul className="divide-y divide-border">
                {model.invitations.map((invitation) => (
                  <InvitationRow
                    key={invitation.id}
                    invitation={invitation}
                    busy={model.withdrawingInvitationId === invitation.id}
                    onWithdraw={model.withdrawInvitation}
                  />
                ))}
              </ul>
            ) : (
              <p className="px-1 py-6 text-sm text-muted-foreground">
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
        // Naming the cascade, because it isn't recoverable and isn't guessable:
        // removal deletes the person's chat conversations in this organization
        // and withdraws invitations they sent, while their documents stay with
        // the organization. Someone who assumed "removal just revokes access"
        // would find out afterwards.
        description={
          removingSelf
            ? "You'll lose access to this organization right away. Your conversations here are deleted for good and any invitations you sent are withdrawn - documents you wrote stay with the organization. Getting back in needs a new invitation from someone who's still a member."
            : `${
                model.removeTarget?.user.name ?? model.removeTarget?.user.email
              } will lose access right away. Their conversations in this organization are deleted for good and any invitations they sent are withdrawn - documents they wrote stay. Adding them back needs a new invitation.`
        }
        confirmLabel={removingSelf ? "Leave organization" : "Remove member"}
        confirmVariant="destructive"
        onConfirm={model.confirmRemove}
        loading={model.removing}
      />
    </>
  );
}
