"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  inviteMember,
  listInvitations,
  listMembers,
  removeMember,
  revokeInvitation,
  updateMemberRole,
} from "@/lib/api/orgs";
import { queryKeys } from "@/lib/query-keys";
import type {
  AssignableRole,
  InviteMemberPayload,
  Member,
  OrgInvitation,
} from "@/lib/api-types";
import { useOrgMembership } from "./use-org-membership";

/**
 * The member and invitation data for one organization.
 *
 * Every hook here takes `orgId` as an argument - never from a module-level
 * "current org" - and puts it in the query key, so switching organizations reads
 * a different cache entry rather than briefly showing the previous org's people.
 * That mirrors the backend, which refuses to infer the org for the same reason.
 */

/** GET /orgs/:orgId/members - readable by any member, not just admins. */
export function useOrgMembers(orgId: string) {
  return useQuery({
    queryKey: queryKeys.orgMembers(orgId),
    queryFn: () => listMembers(orgId),
  });
}

/**
 * GET /orgs/:orgId/invitations - pending invitations, OWNER/ADMIN only.
 *
 * Gated on the caller's role rather than fired and allowed to 403: an ordinary
 * MEMBER opening the members page would otherwise trip the global 403 handler in
 * `providers.tsx` and be redirected off a page they are perfectly entitled to see.
 */
export function useOrgInvitations(orgId: string) {
  const { canManageMembers } = useOrgMembership(orgId);

  return useQuery({
    queryKey: queryKeys.orgInvitations(orgId),
    queryFn: () => listInvitations(orgId),
    enabled: canManageMembers,
  });
}

/**
 * POST /orgs/:orgId/invitations.
 *
 * The response carries the invitation `token`, and with no mailer wired up it is
 * the only copy that will ever exist - the caller must show it. Nothing here
 * logs or discards it.
 *
 * The new row used to be **prepended** into the pending list from this response.
 * It can't be, since M5.1 gave the list its own shape (`OrgInvitation`, with
 * `invitedBy` expanded and `expired` computed server-side): constructing one from
 * a `POST` response would mean inventing two fields the server owns. Invalidating
 * costs a round trip, and nothing waits on it - the just-invited panel already
 * has the link on screen by then.
 */
export function useInviteMember(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InviteMemberPayload) => inviteMember(orgId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.orgInvitations(orgId),
      });
    },
    // 403 (wrong role) and 409 (already a member) are answers about the invite.
    meta: { skipAuthRedirect: true },
  });
}

/**
 * DELETE /orgs/:orgId/invitations/:invitationId - withdraw a pending invite.
 *
 * **Optimistic, unlike removing a member** - and the difference is the failure
 * modes, not the destructiveness. A member removal can be refused by a *rule*
 * (last owner, admin-removing-owner), so a row that vanished and came back would
 * be explaining a policy by flickering. Nothing refuses a withdrawal on policy
 * grounds: a 404 means it was already gone, which is the state the optimistic
 * update just drew anyway. Same reasoning as revoking a session.
 *
 * Rolled back and re-fetched on failure regardless, because a 403 (role changed
 * under you) has to put the row back.
 */
export function useRevokeInvitation(orgId: string) {
  const queryClient = useQueryClient();
  const key = queryKeys.orgInvitations(orgId);

  return useMutation({
    mutationFn: (invitationId: string) => revokeInvitation(orgId, invitationId),
    onMutate: async (invitationId: string) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<OrgInvitation[]>(key);

      queryClient.setQueryData<OrgInvitation[]>(key, (invitations) =>
        invitations?.filter((invitation) => invitation.id !== invitationId),
      );

      return { previous };
    },
    onError: (_error, _invitationId, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
    // 403 here is "your role changed", not "you're in the wrong org".
    meta: { skipAuthRedirect: true },
  });
}

/**
 * DELETE /orgs/:orgId/members/:membershipId.
 *
 * Not optimistic, unlike revoking a session or withdrawing an invitation. Two of
 * its failure modes are *rules* rather than accidents - the last owner can't be
 * removed, and an admin can't remove an owner - so a row that vanished and came
 * back would be explaining a policy by flickering. Removal waits for the server
 * to agree.
 *
 * The pending list is invalidated too, because **removal cascades into it**: the
 * removed person's own unaccepted invitations are withdrawn with them, and those
 * rows are on the same screen. Their chat sessions go as well, but no cache here
 * ever held those - sessions are private to their creator, so nobody else's
 * client has a copy to invalidate.
 */
export function useRemoveMember(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (membershipId: string) => removeMember(orgId, membershipId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.orgMembers(orgId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.orgInvitations(orgId),
      });
      // Removing yourself is allowed (as long as you aren't the last owner), and
      // it changes which orgs you're in.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
    },
    meta: { skipAuthRedirect: true },
  });
}

/**
 * PATCH /orgs/:orgId/members/:membershipId/role - OWNER only.
 *
 * Only ADMIN and MEMBER are assignable: there is no ownership transfer endpoint,
 * so `AssignableRole` excludes OWNER at the type level rather than leaving a
 * 400 to explain it at runtime.
 */
export function useUpdateMemberRole(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      membershipId,
      role,
    }: {
      membershipId: string;
      role: AssignableRole;
    }) => updateMemberRole(orgId, membershipId, role),
    onSuccess: (_membership, { membershipId, role }) => {
      // Patch the row in place so the badge changes at once, then re-fetch. A
      // full invalidate alone would leave the old role on screen for a round
      // trip right after the click that changed it.
      queryClient.setQueryData<Member[]>(queryKeys.orgMembers(orgId), (members) =>
        members?.map((member) =>
          member.id === membershipId ? { ...member, role } : member,
        ),
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.orgMembers(orgId),
      });
      // Demoting yourself from OWNER to ADMIN changes what you may do next.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
    },
    meta: { skipAuthRedirect: true },
  });
}
