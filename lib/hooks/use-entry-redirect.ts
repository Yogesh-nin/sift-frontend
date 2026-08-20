"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated, onTokenChange } from "@/lib/auth";
import { POST_AUTH_DESTINATION } from "./use-establish-session";

/** Where someone with no session is sent. `/login` links on to signup. */
export const SIGNED_OUT_DESTINATION = "/login";

/**
 * Sends whoever lands on `/` to the screen they actually wanted.
 *
 * The mirror of `use-redirect-if-authenticated`, and client-side for the same
 * reason: **the session lives in localStorage, so the server cannot know who is
 * asking.** That rules out the obvious implementations - a server `redirect()`
 * in the page, or a rule in `proxy.ts` - because both would have to guess, and
 * guessing "signed out" means a signed-in visitor watches a sign-in form paint
 * before being thrown off it, which reads as having been logged out.
 *
 * So `/` renders nothing and decides in an effect. A blank frame asserts nothing
 * false; a login form does.
 *
 * `replace`, never `push`: `/` is a decision, not a place. Pushing would put it
 * in history, and Back from `/login` would land on it and be redirected forward
 * again - a trap with no way out but holding the button down.
 *
 * Subscribed to `onTokenChange` like its sibling, which covers the tab left open
 * on `/` while its owner signs in or out somewhere else.
 */
export function useEntryRedirect(): void {
  const router = useRouter();

  useEffect(() => {
    const decide = () =>
      router.replace(
        isAuthenticated() ? POST_AUTH_DESTINATION : SIGNED_OUT_DESTINATION,
      );

    decide();
    return onTokenChange(decide);
  }, [router]);
}
