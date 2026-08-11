"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { setTokens } from "@/lib/auth";

/**
 * Just the token half of an auth response.
 *
 * Narrower than `AuthResponse` on purpose: the OAuth callback reconstructs this
 * from a URL fragment, which carries no `user` object. Nothing here reads `user`
 * anyway — `GET /auth/me` is the source of truth for identity, and it returns
 * memberships that the login response doesn't.
 */
export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** Where a signed-in user lands: the org switcher. */
export const POST_AUTH_DESTINATION = "/orgs";

/**
 * Where a *brand-new founder* lands — the step that gives their auto-created
 * organization a real name. Signup no longer collects one (see
 * `lib/validation/auth.ts`), so without this the first thing they'd see is a name
 * the server made up for them.
 */
export const POST_SIGNUP_DESTINATION = "/welcome";

/**
 * The three things that must happen after *any* successful authentication —
 * password login, signup, refresh-on-callback — in the order they must happen.
 *
 * Every entry point calls this rather than doing it itself, so none of them can
 * drift (an early version that forgot the cache reset showed the previous user's
 * orgs after a second sign-in on the same browser).
 */
export function useEstablishSession() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useCallback(
    (tokens: IssuedTokens, destination: string = POST_AUTH_DESTINATION) => {
      // 1. Store the whole pair first. Anything fetched before this goes out
      //    unauthenticated, and a half-stored pair is not a session.
      setTokens(tokens);

      // 2. Drop everything cached for whoever was here before. Signing in as a
      //    second user on the same browser must not inherit the first one's orgs.
      queryClient.clear();

      // 3. `replace`, not `push` — the back button should not return to a login
      //    form the user has already passed through.
      router.replace(destination);
    },
    [queryClient, router],
  );
}
