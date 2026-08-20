"use client";

import { useCallback, useState } from "react";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import {
  memberActionErrorMessage,
  withdrawInvitationErrorMessage,
} from "@/lib/org-errors";
import type { AssignableRole, Member, OrgInvitation } from "@/lib/api-types";
import { useCurrentUser } from "./use-current-user";
import { useOrgMembership } from "./use-org-membership";
import {
  useOrgInvitations,
  useOrgMembers,
  useRemoveMember,
  useRevokeInvitation,
  useUpdateMemberRole,
} from "./use-org-members";

/**
 * Everything the members screen does. No JSX.
 *
 * The list and its two mutations are one hook rather than three called side by
 * side, because they interact: the confirm dialog's open state is the member
 * pending removal, and "which row is busy" is derived from whichever mutation is
 * in flight.
 *
 * Every `can…` flag here decides what to *draw*. The backend decides what may
 * actually happen, on every request - the same rule as everywhere else in this
 * app, and the reason each mutation still maps a 403 to real copy instead of
 * assuming the hidden button was enough.
 */
export interface MembersScreenModel {
  members: Member[] | undefined;
  loading: boolean;
  loadError: string | null;

  /** Membership id of the row that is the viewer, for "you" and "Leave". */
  ownMembershipId: string | null;
  canManageMembers: boolean;
  canAdministerOrg: boolean;

  invitations: OrgInvitation[] | undefined;
  invitationsLoading: boolean;
  /** Invitation id currently being withdrawn, for per-row busy state. */
  withdrawingInvitationId: string | null;
  withdrawInvitation: (invitationId: string) => void;
  /** Its own slot: an invitation failure must not overwrite a member failure. */
  withdrawError: AuthErrorMessage | null;

  /** Membership id currently being acted on, for per-row busy state. */
  busyMembershipId: string | null;
  changeRole: (membershipId: string, role: AssignableRole) => void;

  removeTarget: Member | null;
  askToRemove: (member: Member) => void;
  cancelRemove: () => void;
  confirmRemove: () => void;
  removing: boolean;

  actionError: AuthErrorMessage | null;
}

export function useMembersScreen(orgId: string): MembersScreenModel {
  const { data: user } = useCurrentUser();
  const { canManageMembers, canAdministerOrg } = useOrgMembership(orgId);

  const membersQuery = useOrgMembers(orgId);
  const invitationsQuery = useOrgInvitations(orgId);
  const roleMutation = useUpdateMemberRole(orgId);
  const removeMutation = useRemoveMember(orgId);
  const withdrawMutation = useRevokeInvitation(orgId);

  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);

  const ownMembershipId =
    membersQuery.data?.find((member) => member.user.id === user?.id)?.id ?? null;

  const changeRole = useCallback(
    (membershipId: string, role: AssignableRole) => {
      roleMutation.mutate({ membershipId, role });
    },
    [roleMutation],
  );

  const withdrawInvitation = useCallback(
    (invitationId: string) => {
      // No confirmation dialog, deliberately. The action is recoverable in one
      // click - inviting the same address again mints a fresh link - and the
      // `AlertDialog` in this app is reserved for things that aren't, so that
      // people don't learn to click through it.
      withdrawMutation.reset();
      withdrawMutation.mutate(invitationId);
    },
    [withdrawMutation],
  );

  const confirmRemove = useCallback(() => {
    if (!removeTarget) return;
    removeMutation.mutate(removeTarget.id, {
      // Closed on both outcomes, but only after the request settles - closing
      // first would tear down the dialog's loading state mid-flight, and on
      // failure would hide the dialog that explains why it failed.
      onSettled: () => setRemoveTarget(null),
    });
  }, [removeMutation, removeTarget]);

  const busyMutation = roleMutation.isPending
    ? roleMutation.variables.membershipId
    : removeMutation.isPending
      ? removeMutation.variables
      : null;

  return {
    members: membersQuery.data,
    loading: membersQuery.isPending,
    loadError: membersQuery.error ? "Couldn't load the member list." : null,

    ownMembershipId,
    canManageMembers,
    canAdministerOrg,

    invitations: invitationsQuery.data,
    invitationsLoading: canManageMembers && invitationsQuery.isPending,
    withdrawingInvitationId: withdrawMutation.isPending
      ? withdrawMutation.variables
      : null,
    withdrawInvitation,
    withdrawError: withdrawMutation.error
      ? withdrawInvitationErrorMessage(withdrawMutation.error)
      : null,

    busyMembershipId: busyMutation,
    changeRole,

    removeTarget,
    askToRemove: setRemoveTarget,
    cancelRemove: () => setRemoveTarget(null),
    confirmRemove,
    removing: removeMutation.isPending,

    // One slot for both mutations: only one can be in flight per row, and two
    // stacked error banners saying similar things is worse than one that is
    // always the most recent.
    actionError:
      roleMutation.error || removeMutation.error
        ? memberActionErrorMessage(roleMutation.error ?? removeMutation.error)
        : null,
  };
}
