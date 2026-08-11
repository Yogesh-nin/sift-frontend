"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { clearTokens } from "@/lib/auth";

/**
 * Opt-out for requests where a 401/403 is an *answer*, not a session problem.
 *
 * Set `meta: { skipAuthRedirect: true }` on a mutation and the global handler
 * leaves it alone. The auth endpoints need this: a 401 from `POST /auth/login`
 * means "wrong password" and must render inline, not clear the token and
 * navigate; a 403 from `POST /auth/signup` means "this invitation belongs to
 * another email" and must certainly not bounce the user to /orgs.
 */
declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { skipAuthRedirect?: boolean };
    queryMeta: { skipAuthRedirect?: boolean };
  }
}

/**
 * The two auth redirects from CLAUDE.md's conventions, in one place so no
 * individual screen has to remember them:
 *
 *   401 → the token is missing or expired; drop it and go to /login
 *   403 → OrgMembershipGuard rejected the org in the URL; go to /orgs
 *
 * Returns whether it handled the error, so callers can skip their own handling.
 */
function handleAuthError(error: unknown, redirect: (href: string) => void): boolean {
  if (!(error instanceof ApiError)) return false;

  if (error.isUnauthorized) {
    // By the time a 401 reaches here, `api-client` has already tried to refresh
    // and failed — so the session really is over, not merely stale.
    clearTokens();
    redirect("/login");
    return true;
  }

  if (error.isForbidden) {
    // The user is authenticated but isn't a member of the org in the URL (or
    // lacks the role). Either way /orgs is where they can pick a valid one.
    redirect("/orgs");
    return true;
  }

  return false;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  // Created in state, not at module scope: on the server a module-level client
  // would be shared across requests and leak one user's data into another's.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error, query) => {
            if (query.meta?.skipAuthRedirect) return;
            handleAuthError(error, (href) => router.replace(href));
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            if (mutation.meta?.skipAuthRedirect) return;
            handleAuthError(error, (href) => router.replace(href));
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, error) => {
              // Retrying a 4xx just repeats the same rejection — and retrying a
              // 401 races the redirect. Only retry genuine transport failures.
              if (error instanceof ApiError && !error.isNetworkError) return false;
              return failureCount < 2;
            },
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
