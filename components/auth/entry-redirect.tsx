"use client";

import { useEntryRedirect } from "@/lib/hooks/use-entry-redirect";

/**
 * Renders nothing; exists so `/` can stay a Server Component while the decision
 * about where to send someone happens in the browser, where the session is.
 *
 * The same arrangement as `RedirectIfAuthenticated`, for the same reason.
 */
export function EntryRedirect() {
  useEntryRedirect();
  return null;
}
