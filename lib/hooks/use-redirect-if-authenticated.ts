"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated, onTokenChange } from "@/lib/auth";
import { POST_AUTH_DESTINATION } from "./use-establish-session";

/**
 * Sends an already-signed-in visitor off the login and signup screens.
 *
 * Runs in an effect rather than gating the render: the token lives in
 * localStorage, which the server can't read, so any attempt to decide this before
 * paint would either mismatch on hydration or blank the page for everyone to
 * spare the rare visitor who is already signed in.
 *
 * This is a convenience, not a guard. It says nothing about whether the token is
 * still valid - only the backend can answer that, and it does, on the next
 * request.
 */
export function useRedirectIfAuthenticated(): void {
  const router = useRouter();

  useEffect(() => {
    const redirect = () => {
      if (isAuthenticated()) router.replace(POST_AUTH_DESTINATION);
    };

    redirect();
    // Also covers signing in from a second tab while this one sits on /login.
    return onTokenChange(redirect);
  }, [router]);
}
