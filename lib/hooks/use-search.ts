"use client";

import { useQuery } from "@tanstack/react-query";
import { search } from "@/lib/api/search";
import { queryKeys } from "@/lib/query-keys";
import { SEARCH_RESULT_LIMIT } from "@/lib/search-config";

/**
 * One search.
 *
 * Deliberately plainer than `useDocumentList`, and every difference is a
 * consequence of what the endpoint is:
 *
 * **No `useInfiniteQuery`.** `nextCursor` is always `null` - search returns a
 * ranked top-K and does not page. Wiring an infinite query to it would build a
 * "load more" affordance that can never fire.
 *
 * **No polling.** The document screens poll because a background worker changes
 * `embeddingStatus` under them and there is no push channel. Results do not
 * change on their own; they change when someone edits a document, which is not
 * something this screen is watching for. A poll here would be a repeated paid
 * embedding call for an answer that is already correct.
 *
 * **`enabled` on a non-empty query**, so mounting the screen with an empty box
 * costs nothing. There is no browse mode: the backend requires `q`.
 *
 * **`staleTime: Infinity`.** The same question asked twice has the same answer
 * until the corpus changes, and asking again costs money. React Query's default
 * would refetch on window focus - for a search screen left open in a background
 * tab, that is a request for switching applications. Returning to an earlier
 * query reads the cache.
 */
export function useSearch(orgId: string, query: string) {
  const trimmed = query.trim();

  return useQuery({
    queryKey: queryKeys.searchResults(orgId, trimmed, SEARCH_RESULT_LIMIT),
    queryFn: () => search(orgId, { q: trimmed, limit: SEARCH_RESULT_LIMIT }),
    enabled: trimmed.length > 0,
    staleTime: Infinity,
    // A 429 or a 503 both mean "try again shortly", and burning the default
    // three retries against a rate limit is how a rate limit gets worse.
    retry: false,
  });
}
