"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth";
import { queryKeys } from "@/lib/query-keys";
import type { CurrentUser } from "@/lib/api-types";

/**
 * GET /auth/me — the authenticated user plus every org they belong to.
 *
 * This is the only way to discover what a user can act on: the JWT holds just
 * `{ sub, email }`, so memberships and roles come from here and nowhere else.
 * Call it after login and after accepting an invite (invalidate the key), since
 * both change the membership list.
 */
export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: () => api.get<CurrentUser>("/auth/me"),
    // No token means no point asking — the request would only 401 and bounce
    // the user to /login, which is wrong on a public page like /signup.
    enabled: isAuthenticated(),
  });
}
