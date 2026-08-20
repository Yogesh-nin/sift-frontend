"use client";

import { useCallback, useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { resendVerificationEmail } from "@/lib/api/auth";
import { ApiError } from "@/lib/api-client";
import {
  resendVerificationErrorMessage,
  type AuthErrorMessage,
} from "@/lib/auth-errors";
import { queryKeys } from "@/lib/query-keys";

/**
 * Mirrors the backend's own 60-second cooldown between confirmation emails.
 *
 * Not a guess: `EmailVerificationService` refuses a second send inside a minute
 * with a 400, so without this an ordinary impatient second click earns an error
 * message for behaving normally. The server's copy is still the one that counts -
 * this one can't know about a link sent at signup or from another tab, which is
 * why the 400 is still mapped to real copy.
 */
const COOLDOWN_MS = 60_000;

export interface ResendVerificationModel {
  resend: () => void;
  sending: boolean;
  /** A link went out just now - worth confirming, since nothing else changes on screen. */
  sent: boolean;
  /** Whole seconds left before another send is allowed; 0 when ready. */
  cooldownSeconds: number;
  error: AuthErrorMessage | null;
}

export function useResendVerification(): ResendVerificationModel {
  const queryClient = useQueryClient();
  const [readyAt, setReadyAt] = useState<number | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const mutation = useMutation({
    mutationFn: resendVerificationEmail,
    onSuccess: () => setReadyAt(Date.now() + COOLDOWN_MS),
    onError: (error) => {
      // 409 means the address was confirmed elsewhere - in another tab, or by
      // clicking the link on a phone. The banner asking for this is drawn from
      // `/auth/me`, so refetching is what makes it disappear.
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      }
    },
    // 400/409 here are answers about the *link*, not about the session.
    meta: { skipAuthRedirect: true },
  });

  // One interval that exists only while a cooldown is running, so an idle screen
  // isn't re-rendering once a second forever.
  useEffect(() => {
    if (readyAt === null) return;

    const tick = () => {
      const remaining = Math.max(0, readyAt - Date.now());
      setCooldownSeconds(Math.ceil(remaining / 1000));
      if (remaining === 0) setReadyAt(null);
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [readyAt]);

  const resend = useCallback(() => {
    if (readyAt !== null) return;
    mutation.mutate();
  }, [mutation, readyAt]);

  return {
    resend,
    sending: mutation.isPending,
    sent: mutation.isSuccess && cooldownSeconds > 0,
    cooldownSeconds,
    error: mutation.error ? resendVerificationErrorMessage(mutation.error) : null,
  };
}
