"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { acceptInvitationByToken } from "@/lib/api/orgs";
import { ApiError } from "@/lib/api-client";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { acceptInvitationErrorMessage } from "@/lib/org-errors";
import { queryKeys } from "@/lib/query-keys";
import { useCurrentUser } from "./use-current-user";
import { useIsAuthenticated } from "./use-is-authenticated";
import { useSignOut } from "./use-sign-out";

/**
 * `/invite/[token]` — redeeming an invitation link.
 *
 * Nothing can be shown *about* the invitation before it is accepted: there is no
 * endpoint to look one up by token, and there shouldn't be, since a token is a
 * bearer credential and a preview route would let anyone holding a guess probe
 * for organization names. So this screen asks for a decision it can't fully
 * describe, and the copy has to be honest about that.
 *
 * Accepting is an explicit action rather than something that fires on load.
 * Joining an organization is a state change, and a link that quietly performs one
 * on arrival is a link that gets triggered by a mail scanner.
 */
export interface AcceptInviteModel {
  /** Whether this browser holds a session — the two halves of this screen. */
  signedIn: boolean;
  /** The account currently signed in, so a mismatch can be named. */
  currentEmail: string | null;

  accept: () => void;
  accepting: boolean;
  error: AuthErrorMessage | null;
  /** True once the wrong-account case is the likely explanation. */
  wrongAccount: boolean;

  signOut: () => void;
  signingOut: boolean;

  /** Where to send someone who doesn't have an account yet, or has one elsewhere. */
  signupHref: string;
  loginHref: string;
}

export function useAcceptInvite(token: string): AcceptInviteModel {
  const router = useRouter();
  const queryClient = useQueryClient();
  const signedIn = useIsAuthenticated();
  const { data: user } = useCurrentUser();
  const signOutMutation = useSignOut();

  const mutation = useMutation({
    mutationFn: () => acceptInvitationByToken(token),
    onSuccess: (membership) => {
      // Three caches change at once. `currentUser` matters twice over: it holds
      // the membership list *and* `emailVerified`, and redeeming a token that was
      // sent to this address is itself proof of the inbox — the backend marks the
      // account verified as a side effect of this call.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myInvitations });
      router.replace(`/orgs/${membership.orgId}`);
    },
    // 403 means the invitation belongs to a different address — an answer about
    // the invitation, not a sign the session is bad.
    meta: { skipAuthRedirect: true },
  });

  const accept = useCallback(() => mutation.mutate(), [mutation]);

  const error = mutation.error
    ? acceptInvitationErrorMessage(mutation.error)
    : null;

  return {
    signedIn,
    currentEmail: user?.email ?? null,

    accept,
    accepting: mutation.isPending,
    error,
    // 403 is "issued to a different address" or "your own address isn't
    // confirmed" — in both cases the useful offer is to sign in as someone else.
    wrongAccount:
      mutation.error instanceof ApiError && mutation.error.status === 403,

    signOut: () => signOutMutation.mutate(),
    signingOut: signOutMutation.isPending,

    // The token rides along so neither route dead-ends: signing up with it joins
    // the inviting org directly, and signing in comes back here to finish.
    signupHref: `/signup?invitation=${encodeURIComponent(token)}`,
    loginHref: `/login?next=${encodeURIComponent(`/invite/${token}`)}`,
  };
}
