"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { OAUTH_FAILED_URL } from "@/lib/auth-errors";
import { useEstablishSession } from "./use-establish-session";

/**
 * Completes the Google sign-in the backend started.
 *
 * The backend finishes the OAuth exchange (it holds the client secret) and
 * redirects the browser here with the whole token triple in the URL **fragment**:
 *
 *     /auth/callback#accessToken=<jwt>&refreshToken=<opaque>&expiresIn=900
 *
 * A fragment rather than a query string because fragments are never transmitted
 * to a server — they stay out of access logs, proxy logs, and the `Referer`
 * header. That matters more now than it did with one token: the refresh token is
 * a 30-day credential, and a query string would put it in the server's logs on
 * the way in and in `document.referrer` on the way out.
 *
 * Both outcomes navigate away, so this holds no state: a failure lands back on
 * /login, where the message sits next to the controls to try again.
 */
export function useOAuthCallback(): void {
  const establishSession = useEstablishSession();
  const router = useRouter();

  // Consuming a token is not idempotent — it navigates. React 19 StrictMode runs
  // effects twice in development, so guard rather than firing two navigations.
  const consumed = useRef(false);

  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;

    const fragment = new URLSearchParams(
      window.location.hash.replace(/^#/, ""),
    );

    const accessToken = fragment.get("accessToken");
    const refreshToken = fragment.get("refreshToken");
    const expiresIn = Number(fragment.get("expiresIn"));

    // All three or nothing. Storing an access token without its refresh token
    // would produce a session that dies silently in 15 minutes with no way to
    // renew it — worse than failing here, where the user can simply try again.
    if (!accessToken || !refreshToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      router.replace(OAUTH_FAILED_URL);
      return;
    }

    // Strip the fragment before navigating, so the tokens are not sitting in the
    // history entry for anyone who presses Back.
    window.history.replaceState(null, "", window.location.pathname);

    // OAuth users who are new founders get an org named after them too, but this
    // path can't tell a first sign-in from a returning one — the response is
    // identical either way. Sending everyone to /orgs is the safe default; the
    // placeholder name is renameable from there.
    establishSession({ accessToken, refreshToken, expiresIn });
  }, [establishSession, router]);
}
