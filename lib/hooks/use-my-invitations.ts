"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { acceptInvitationById, listMyInvitations } from "@/lib/api/orgs";
import { queryKeys } from "@/lib/query-keys";
import type { PendingInvitation } from "@/lib/api-types";
import { useCurrentUser } from "./use-current-user";

/**
 * GET /orgs/invitations/mine - invitations waiting for *this* address.
 *
 * Gated on `emailVerified` rather than fired hopefully: the backend answers 403
 * until the address is confirmed, so an ungated query would spend a request to
 * be told something `/auth/me` already said, and - worse - that 403 would trip
 * the global "not a member of this org" redirect in `providers.tsx`. Hence both
 * `enabled` and `skipAuthRedirect`.
 *
 * `verificationPending` is returned so the caller can say *why* the list is
 * missing. Rendering nothing would be a lie of omission for exactly the person
 * this endpoint exists for: someone invited by email who signed up through
 * Google, whose invitation is real and invisible until they confirm.
 */
export function useMyInvitations() {
  const { data: user } = useCurrentUser();
  const verified = user?.emailVerified === true;

  const query = useQuery({
    queryKey: queryKeys.myInvitations,
    queryFn: listMyInvitations,
    enabled: verified,
    meta: { skipAuthRedirect: true },
  });

  return {
    ...query,
    invitations: query.data,
    /** There may be invitations, but the address has to be confirmed to see them. */
    verificationPending: user !== undefined && !verified,
  };
}

/**
 * POST /orgs/invitations/:id/accept - join by id, no token needed.
 *
 * Accepting changes three cached things at once: the membership list inside
 * `/auth/me`, the org list the switcher reads, and this invitation list. All
 * three are invalidated together, because a UI that joined an org and still
 * didn't show it is indistinguishable from one that failed.
 */
export function useAcceptInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitation: PendingInvitation) =>
      acceptInvitationById(invitation.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myInvitations });
    },
    // 403 here means the invitation belongs to another address, or this one
    // isn't confirmed - both are answers about the invitation, not a sign that
    // the user wandered into an org they don't belong to.
    meta: { skipAuthRedirect: true },
  });
}
