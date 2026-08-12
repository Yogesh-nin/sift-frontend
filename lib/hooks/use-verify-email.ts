"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { verifyEmail } from "@/lib/api/auth";
import { verifyEmailErrorMessage, type AuthErrorMessage } from "@/lib/auth-errors";
import { queryKeys } from "@/lib/query-keys";
import { useIsAuthenticated } from "./use-is-authenticated";

export type VerifyEmailStatus = "no-token" | "verifying" | "verified" | "failed";

export interface VerifyEmailModel {
  status: VerifyEmailStatus;
  /** The confirmed address, once the server tells us which one it was. */
  email: string | null;
  error: AuthErrorMessage | null;
  /** Whether this browser holds a session, which decides where "next" goes. */
  signedIn: boolean;
}

/**
 * The confirm-your-email screen.
 *
 * The link the backend mails points here with `?token=…`; the page lifts the
 * token out and POSTs it, because a token in a query string ends up in access
 * logs, proxy logs and `Referer` headers, and this one is a credential.
 *
 * **Fires exactly once, guarded by a ref.** The token is single-use: a second
 * POST is answered 400, which would show "that link didn't work" to someone
 * whose address was just confirmed successfully.
 *
 * Plain state and a bare promise rather than `useMutation`, and that is not a
 * style preference — it was a bug. React mounts, tears down, and remounts
 * effects in development; the ref survives that, so `mutate()` ran once, but
 * React Query detaches a mutation observer when its subscription is torn down,
 * so the result arrived at nothing and the screen sat on "Confirming…" forever.
 * A one-shot side effect isn't cached server state, and modelling it as such
 * bought nothing to pay for that. The query cache is still notified below,
 * because two *queries* really do change here.
 *
 * Whoever arrives may not be signed in *in this browser* — the link is commonly
 * opened on a phone from a mail client — so nothing here assumes a session.
 */
export function useVerifyEmail(token: string | null): VerifyEmailModel {
  const queryClient = useQueryClient();
  const signedIn = useIsAuthenticated();

  const [status, setStatus] = useState<VerifyEmailStatus>(
    token ? "verifying" : "no-token",
  );
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState<AuthErrorMessage | null>(null);

  const started = useRef(false);

  useEffect(() => {
    if (started.current || !token) return;
    started.current = true;

    verifyEmail(token)
      .then((response) => {
        setEmail(response.email);
        setStatus("verified");
        // `GET /auth/me` carries `emailVerified`, and the pending-invitations
        // list was a 403 until this moment. Both are stale the instant this
        // succeeds — and both are no-ops when nobody is signed in here.
        void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
        void queryClient.invalidateQueries({ queryKey: queryKeys.myInvitations });
      })
      .catch((cause: unknown) => {
        setError(verifyEmailErrorMessage(cause));
        setStatus("failed");
      });
  }, [queryClient, token]);

  return { status, email, error, signedIn };
}
