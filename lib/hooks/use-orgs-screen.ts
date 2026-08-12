"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { acceptInvitationErrorMessage } from "@/lib/org-errors";
import type { OrgWithRole, PendingInvitation } from "@/lib/api-types";
import { useMyOrgs } from "./use-my-orgs";
import { useAcceptInvitation, useMyInvitations } from "./use-my-invitations";

/**
 * Everything `/orgs` does. No JSX.
 *
 * The two lists it shows are different in kind, which is why they aren't merged:
 * organizations you're *in*, and invitations you could act on. Only the second
 * can be blocked by an unconfirmed email address, and only the second disappears
 * when acted upon.
 */
export interface OrgsScreenModel {
  orgs: OrgWithRole[] | undefined;
  loading: boolean;
  loadError: string | null;

  invitations: PendingInvitation[] | undefined;
  /** Invitations can't be listed until the address is confirmed — say so, don't hide it. */
  verificationPending: boolean;

  accept: (invitation: PendingInvitation) => void;
  /** The invitation currently being accepted, for per-row busy state. */
  acceptingId: string | null;
  acceptError: AuthErrorMessage | null;
}

export function useOrgsScreen(): OrgsScreenModel {
  const router = useRouter();
  const orgsQuery = useMyOrgs();
  const invitationsQuery = useMyInvitations();
  const acceptMutation = useAcceptInvitation();

  const accept = useCallback(
    (invitation: PendingInvitation) => {
      acceptMutation.mutate(invitation, {
        // Land in the org that was just joined. Staying on `/orgs` to watch a
        // row move from one list to the other is technically correct and reads
        // as nothing having happened.
        onSuccess: (membership) => router.push(`/orgs/${membership.orgId}`),
      });
    },
    [acceptMutation, router],
  );

  return {
    orgs: orgsQuery.data,
    loading: orgsQuery.isPending,
    loadError: orgsQuery.error ? "Couldn't load your organizations." : null,

    invitations: invitationsQuery.invitations,
    verificationPending: invitationsQuery.verificationPending,

    accept,
    acceptingId: acceptMutation.isPending
      ? (acceptMutation.variables?.id ?? null)
      : null,
    acceptError: acceptMutation.error
      ? acceptInvitationErrorMessage(acceptMutation.error)
      : null,
  };
}
