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
 * Opt-outs for requests where a 401/403 is an *answer*, not a session problem.
 *
 * `skipAuthRedirect` disables **both** redirects. The auth endpoints need it: a
 * 401 from `POST /auth/login` means "wrong password" and must render inline, not
 * clear the token and navigate; a 403 from `POST /auth/signup` means "this
 * invitation belongs to another email" and must certainly not bounce to /orgs.
 *
 * `skipForbiddenRedirect` disables only the 403 half, and is the one most routes
 * want. The document endpoints are the clearest case: a 403 there means "you can
 * read this but didn't write it", which is a fact about one document — sending
 * that user to the org picker would eject them from an organization they are
 * plainly a member of. Their 401s are still real expired sessions and must still
 * route to /login, which is exactly what the blunt flag would have suppressed.
 */
declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      skipAuthRedirect?: boolean;
      skipForbiddenRedirect?: boolean;
    };
    queryMeta: {
      skipAuthRedirect?: boolean;
      skipForbiddenRedirect?: boolean;
    };
  }
}

/** Neither flag set is the default: both redirects apply. */
type RedirectPolicy = {
  skipAuthRedirect?: boolean;
  skipForbiddenRedirect?: boolean;
};

/**
 * The two auth redirects from CLAUDE.md's conventions, in one place so no
 * individual screen has to remember them:
 *
 *   401 → the token is missing or expired; drop it and go to /login
 *   403 → OrgMembershipGuard rejected the org in the URL; go to /orgs
 *
 * Returns whether it handled the error, so callers can skip their own handling.
 */
function handleAuthError(
  error: unknown,
  redirect: (href: string) => void,
  policy: RedirectPolicy = {},
): boolean {
  if (!(error instanceof ApiError)) return false;
  if (policy.skipAuthRedirect) return false;

  if (error.isUnauthorized) {
    // By the time a 401 reaches here, `api-client` has already tried to refresh
    // and failed — so the session really is over, not merely stale.
    clearTokens();
    redirect("/login");
    return true;
  }

  if (error.isForbidden) {
    if (policy.skipForbiddenRedirect) return false;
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
            handleAuthError(error, (href) => router.replace(href), query.meta);
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            handleAuthError(
              error,
              (href) => router.replace(href),
              mutation.meta,
            );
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
