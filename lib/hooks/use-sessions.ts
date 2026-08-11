"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listSessions, revokeSession } from "@/lib/api/auth";
import { isAuthenticated } from "@/lib/auth";
import { queryKeys } from "@/lib/query-keys";
import type { Session } from "@/lib/api-types";

/**
 * GET /auth/sessions — every device currently logged in.
 *
 * Ordered by the server, newest activity first, with `current: true` on the one
 * making the request. The client doesn't have to work out which row is itself:
 * the access token carries a `sid` claim and the server answers from it.
 */
export function useSessions() {
  return useQuery({
    queryKey: queryKeys.sessions,
    queryFn: listSessions,
    enabled: isAuthenticated(),
    // `lastActiveAt` only moves on a refresh (every 15 minutes at most), so
    // anything shorter than that is re-fetching to see the same numbers.
    staleTime: 60_000,
  });
}

/**
 * DELETE /auth/sessions/:id — "log out that device".
 *
 * Optimistic, because the list is the only feedback: a row that lingers for a
 * round trip reads as a failed click on a security screen, which is the worst
 * place to leave someone guessing. Rolled back and re-fetched on failure.
 */
export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: revokeSession,
    onMutate: async (sessionId: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.sessions });
      const previous = queryClient.getQueryData<Session[]>(queryKeys.sessions);

      queryClient.setQueryData<Session[]>(queryKeys.sessions, (sessions) =>
        sessions?.filter((session) => session.id !== sessionId),
      );

      return { previous };
    },
    onError: (_error, _sessionId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.sessions, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
    },
  });
}
