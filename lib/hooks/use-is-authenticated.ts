"use client";

import { useSyncExternalStore } from "react";
import { isAuthenticated, onTokenChange } from "@/lib/auth";

/** Server snapshot: there is no localStorage there, so nobody is signed in. */
function serverSnapshot(): boolean {
  return false;
}

/**
 * "Does this browser hold a session?", as a value safe to *render*.
 *
 * The token lives in localStorage, which the server cannot read, so reading it
 * during render would hydrate one tree and then paint another. `useSyncExternalStore`
 * is the sanctioned way to say that: the server snapshot is always `false`, and
 * React re-renders once on the client with the real answer instead of warning
 * about a mismatch.
 *
 * The subscription is `onTokenChange`, so signing out — including from another
 * tab — updates every screen watching this rather than leaving a stale shell.
 *
 * Like everything token-side, this is a convenience for choosing what to draw.
 * Whether the session is actually *valid* is the backend's answer, given on the
 * next request.
 */
export function useIsAuthenticated(): boolean {
  return useSyncExternalStore(onTokenChange, isAuthenticated, serverSnapshot);
}
