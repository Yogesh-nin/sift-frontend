"use client";

import { useCallback, useState } from "react";
import type { Session } from "@/lib/api-types";
import { useRevokeSession, useSessions } from "./use-sessions";
import { useSignOutEverywhere } from "./use-sign-out";

/**
 * Everything the sessions screen does. No JSX - `SessionsScreen` renders this.
 *
 * It exists as its own hook rather than three called side by side in the
 * component, because the three interact: the confirm dialog's open state is tied
 * to the mutation's lifecycle, and "which row is busy" is derived from the
 * revoke mutation's variables.
 */
export interface SessionsScreenModel {
  sessions: Session[] | undefined;
  loading: boolean;
  loadError: string | null;

  /** The session id currently being revoked, if any - for per-row busy state. */
  revokingId: string | null;
  revoke: (sessionId: string) => void;
  revokeError: string | null;

  confirmOpen: boolean;
  setConfirmOpen: (open: boolean) => void;
  signOutEverywhere: () => void;
  signingOutEverywhere: boolean;
  signOutEverywhereError: string | null;
}

export function useSessionsScreen(): SessionsScreenModel {
  const { data, isPending, error } = useSessions();
  const revokeMutation = useRevokeSession();
  const signOutAll = useSignOutEverywhere();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const signOutEverywhere = useCallback(() => {
    signOutAll.mutate(undefined, {
      // Close only on failure. On success the hook navigates to /login, and
      // closing first would animate the dialog out over a page that is leaving.
      onError: () => setConfirmOpen(false),
    });
  }, [signOutAll]);

  return {
    sessions: data,
    loading: isPending,
    loadError: error ? "Couldn't load your sessions." : null,

    revokingId: revokeMutation.isPending ? revokeMutation.variables : null,
    revoke: revokeMutation.mutate,
    revokeError: revokeMutation.error
      ? "That device is still signed in - the request didn't go through."
      : null,

    confirmOpen,
    setConfirmOpen,
    signOutEverywhere,
    signingOutEverywhere: signOutAll.isPending,
    signOutEverywhereError: signOutAll.error
      ? "Couldn't sign out everywhere. You're still signed in here."
      : null,
  };
}
