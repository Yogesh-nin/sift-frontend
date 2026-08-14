"use client";

import { useCallback } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getDocument, getOrgDetail, listDocuments } from "@/lib/api/documents";
import { queryKeys } from "@/lib/query-keys";
import { DOCUMENTS_PAGE_SIZE } from "@/lib/documents-config";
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
 * `nextCursor` and nothing else — a full page is explicitly not a signal that
 * more exist, and inferring one from `data.length === limit` would loop forever
 * on an exactly-full last page.
 *
 * The filters are part of the query key, so typing in the search box builds a
 * separate cache entry and clearing it restores the unfiltered list instantly
 * instead of re-walking it.
 */
export function useDocumentList(orgId: string, filters: DocumentListFilters) {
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
 * this works at all — and why the placeholder is marked as such rather than
 * written into the cache: a summary is not a document, and treating it as one
 * would render an empty body as if it were real.
 */
export function useDocument(orgId: string, documentId: string) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: queryKeys.document(orgId, documentId),
    queryFn: () => getDocument(orgId, documentId),
    placeholderData: () => {
      const summary = findLoadedSummary(queryClient, orgId, documentId);
      return summary ? { ...summary, content: "" } : undefined;
    },
  });
}

/**
 * `GET /orgs/:orgId` — the org with its counts.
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
