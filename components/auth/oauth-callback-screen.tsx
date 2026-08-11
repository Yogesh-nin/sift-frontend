"use client";

import { Loader2 } from "lucide-react";
import { useOAuthCallback } from "@/lib/hooks/use-oauth-callback";

/**
 * Where Google sends the browser back to.
 *
 * Only ever shows one thing, because both outcomes navigate away: success goes on
 * to the org list, and a missing token goes back to /login carrying a message.
 * Visible for a fraction of a second either way.
 */
export function OAuthCallbackScreen() {
  useOAuthCallback();

  return (
    <div
      className="flex flex-col items-center gap-4 py-12 text-center"
      // Announced once when it appears, for anyone who can't see the spinner.
      role="status"
    >
      <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
      <p className="text-sm text-muted-foreground">Finishing sign-in…</p>
    </div>
  );
}
