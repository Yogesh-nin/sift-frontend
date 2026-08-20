"use client";

import { useCallback } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getDocument,
  getDocumentChunks,
  getOrgDetail,
  listDocuments,
} from "@/lib/api/documents";
import { queryKeys } from "@/lib/query-keys";
import { DOCUMENTS_PAGE_SIZE } from "@/lib/documents-config";
import { isEmbeddingInFlight } from "@/lib/embedding";
import { useEmbeddingPollClock } from "./use-embedding-poll";
import type {
  Document,
  DocumentSort,
  DocumentSummary,
  PaginatedDocuments,
} from "@/lib/api-types";

/**
 * Reads for the document screens.
 *
 * Every hook takes `orgId` explicitly and puts it in the query key, so switching
 * organizations reads a different cache entry rather than briefly showing the
 * previous org's documents. The backend refuses to infer the org for the same
 * reason this refuses to hide it.
 *
 * Note which failures are *not* opted out of the global redirects here: a 403 on
 * reading a document or its list comes from `OrgMembershipGuard` and genuinely
 * does mean "not a member of this org", so the redirect to /orgs is right. Only
 * the *write* paths in `use-document-mutations.ts` can 403 for a different
 * reason, and only they opt out.
 *
 * **Three of these poll**, because M3's embedding pipeline is asynchronous and
 * the backend has no push channel: a document is saved, a background worker
 * embeds it a second or two later, and the only way a browser finds out is by
 * asking again. The schedule, and the reason it eventually stops asking, are in
 * `lib/embedding.ts`. Polling is keyed on the *status* - a document that is
 * `READY` or `FAILED` is not going to move, and neither is a query about one.
 */

export interface DocumentListFilters {
  /** Title substring. Content search is M4. */
  q?: string;
  sort?: DocumentSort;
}

/**
 * The paginated document list.
 *
 * `useInfiniteQuery` over the backend's keyset cursor. `getNextPageParam` reads
 * `nextCursor` and nothing else - a full page is explicitly not a signal that
 * more exist, and inferring one from `data.length === limit` would loop forever
 * on an exactly-full last page.
 *
 * The filters are part of the query key, so typing in the search box builds a
 * separate cache entry and clearing it restores the unfiltered list instantly
 * instead of re-walking it.
 */
export function useDocumentList(orgId: string, filters: DocumentListFilters) {
  // On the slower of the two schedules on purpose: refetching this is a request
  // per page loaded so far, not one request, and it runs alongside the open
  // document's own poll against a backend that throttles at 100/minute.
  const poll = useEmbeddingPollClock("list");

  return useInfiniteQuery({
    queryKey: queryKeys.documentList(orgId, filters),
    queryFn: ({ pageParam }) =>
      listDocuments(orgId, {
        ...filters,
        cursor: pageParam,
        limit: DOCUMENTS_PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: PaginatedDocuments) =>
      lastPage.nextCursor ?? undefined,
    refetchInterval: (query) =>
      poll(
        flattenDocuments(query.state.data?.pages).some((document) =>
          isEmbeddingInFlight(document.embeddingStatus),
        ),
      ),
  });
}

/** Flattens the pages into the single list a view actually renders. */
export function flattenDocuments(
  pages: PaginatedDocuments[] | undefined,
): DocumentSummary[] {
  return pages?.flatMap((page) => page.data) ?? [];
}

/**
 * One document, including its body.
 *
 * `placeholderData` seeds the header from whatever the list already loaded, so
 * opening a document paints its title, author and dates immediately and only the
 * body streams in. The list carries every field except `content`, which is why
 * this works at all - and why the placeholder is marked as such rather than
 * written into the cache: a summary is not a document, and treating it as one
 * would render an empty body as if it were real.
 */
export function useDocument(orgId: string, documentId: string) {
  const queryClient = useQueryClient();
  const poll = useEmbeddingPollClock();

  return useQuery({
    queryKey: queryKeys.document(orgId, documentId),
    queryFn: () => getDocument(orgId, documentId),
    placeholderData: () => {
      const summary = findLoadedSummary(queryClient, orgId, documentId);
      return summary ? { ...summary, content: "" } : undefined;
    },
    // `query.state.data` is the real response, never the placeholder above, so
    // this cannot start polling off a summary the list happened to be holding.
    refetchInterval: (query) =>
      poll(isEmbeddingInFlight(query.state.data?.embeddingStatus)),
  });
}

/**
 * `GET /orgs/:orgId/documents/:documentId/chunks` - how a document was split.
 *
 * **Disabled until asked for.** Every other read on this screen is small and
 * unconditional; this one carries the full text of every chunk, so a maximum
 * -length document is a couple of hundred chunks of prose fetched for a panel
 * most readers never open. `enabled` is the whole reason the indexing panel is a
 * disclosure rather than something always on screen.
 *
 * It polls on its own status rather than the document's: while a re-embed is in
 * flight these are still the *previous* content's chunks, and this response is
 * the thing that knows when they have been replaced.
 */
export function useDocumentChunks(
  orgId: string,
  documentId: string,
  { enabled }: { enabled: boolean },
) {
  const poll = useEmbeddingPollClock();

  return useQuery({
    queryKey: queryKeys.documentChunks(orgId, documentId),
    queryFn: () => getDocumentChunks(orgId, documentId),
    enabled,
    refetchInterval: (query) =>
      poll(isEmbeddingInFlight(query.state.data?.embeddingStatus)),
  });
}

/**
 * `GET /orgs/:orgId` - the org with its counts.
 *
 * Separate from the list because it answers a question the list structurally
 * cannot: how many documents there are in total. A keyset-paginated client only
 * ever holds one page.
 */
export function useOrgDetail(orgId: string) {
  return useQuery({
    queryKey: queryKeys.orgDetail(orgId),
    queryFn: () => getOrgDetail(orgId),
  });
}

/**
 * Warms the detail cache on hover/focus of a list row.
 *
 * The cheapest perceived-speed win available here: by the time the click lands,
 * the body is usually already in hand. `prefetchQuery` no-ops when the entry is
 * fresh, so this is safe to fire on every pointer that crosses a row.
 */
export function usePrefetchDocument(orgId: string) {
  const queryClient = useQueryClient();

  return useCallback(
    (documentId: string) => {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.document(orgId, documentId),
        queryFn: () => getDocument(orgId, documentId),
      });
    },
    [queryClient, orgId],
  );
}

/**
 * Finds a document's summary in whichever list page already holds it.
 *
 * Scans every cached list for this org rather than one known key, because the
 * user may have arrived from a filtered or differently-sorted list and each of
 * those is its own cache entry.
 */
function findLoadedSummary(
  queryClient: ReturnType<typeof useQueryClient>,
  orgId: string,
  documentId: string,
): DocumentSummary | undefined {
  const lists = queryClient.getQueriesData<{ pages: PaginatedDocuments[] }>({
    queryKey: queryKeys.documents(orgId),
  });

  for (const [, page] of lists) {
    const match = page?.pages
      ?.flatMap((p) => p.data)
      .find((doc) => doc.id === documentId);
    if (match) return match;
  }
  return undefined;
}

/** Narrowing helper for views that must not treat a seeded placeholder as loaded content. */
export function isPlaceholderDocument(
  document: Document | undefined,
  isPlaceholder: boolean,
): boolean {
  return isPlaceholder && document !== undefined;
}
