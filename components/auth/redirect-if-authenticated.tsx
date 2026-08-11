"use client";

import { useRedirectIfAuthenticated } from "@/lib/hooks/use-redirect-if-authenticated";

/**
 * Renders nothing; exists so a server layout can opt into a client-only effect
 * without becoming a client component itself and dragging its whole subtree along.
 */
export function RedirectIfAuthenticated() {
  useRedirectIfAuthenticated();
  return null;
}
