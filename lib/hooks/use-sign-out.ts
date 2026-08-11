"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logout, logoutAll } from "@/lib/api/auth";
import { clearTokens, getRefreshToken } from "@/lib/auth";

/**
 * Signing out, for real.
 *
 * This used to be a lie — there was no revocation endpoint, so "sign out" only
 * dropped the token locally. `POST /auth/logout` now ends the session server-side,
 * so the UI can say plainly what it does.
 *
 * Order matters: send the refresh token *first*, then forget it. Clearing first
 * would leave the session alive on the server with nothing left to kill it with.
 */
function useEndSession() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useCallback(() => {
    // Cached org and member data outlives the tokens otherwise, and would be
    // visible to whoever signs in next on this machine.
    clearTokens();
    queryClient.clear();
    router.replace("/login");
  }, [queryClient, router]);
}

/**
 * Ends this session — "sign out".
 *
 * The access token issued alongside stays valid for its remaining lifetime (at
 * most 15 minutes); nothing stored about it can be checked, which is what
 * stateless means. Use `useSignOutEverywhere` when that tail matters.
 */
export function useSignOut() {
  const endSession = useEndSession();

  return useMutation({
    mutationFn: async () => {
      const refreshToken = getRefreshToken();
      // Nothing to revoke — the local state is already the whole session.
      if (!refreshToken) return;
      await logout(refreshToken);
    },
    // The endpoint always answers 204, so a failure here means the request never
    // arrived. Sign out locally regardless: refusing to would trap someone
    // offline in a session they asked to leave, and the token they keep is one
    // they already had.
    onSettled: endSession,
    meta: { skipAuthRedirect: true },
  });
}

/**
 * Ends every session on the account, immediately — including this one.
 *
 * Unlike a single sign-out this does reach access tokens already in the wild: the
 * backend stamps a revocation instant and refuses anything issued before it. This
 * is the remedy after a lost laptop, so it must not be quietly best-effort — if
 * the request fails, the caller shows the error and the user stays signed in
 * rather than being told something happened that didn't.
 */
export function useSignOutEverywhere() {
  const endSession = useEndSession();

  return useMutation({
    mutationFn: logoutAll,
    onSuccess: endSession,
    meta: { skipAuthRedirect: true },
  });
}
