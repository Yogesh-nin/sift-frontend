"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { documentListErrorMessage } from "@/lib/document-errors";
import {
  QUOTA_WARNING_THRESHOLD,
  SEARCH_DEBOUNCE_MS,
} from "@/lib/documents-config";
import type { DocumentSort, DocumentSummary } from "@/lib/api-types";
import {
  flattenDocuments,
  useDocumentList,
  useOrgDetail,
  usePrefetchDocument,
} from "./use-documents";

/**
 * Everything the document list screen does. No JSX.
 *
 * The search term is held twice on purpose: `search` is what the input shows and
 * must update on every keystroke, `debouncedSearch` is what goes in the query key.
 * Binding the query to the raw value would start a fresh keyset walk per
 * character - each one a full round trip, none of them a filter over data already
 * in hand.
 */
export interface DocumentsScreenModel {
  documents: DocumentSummary[];
  /** First load only. Paging and re-filtering keep the previous list on screen. */
  loading: boolean;
  loadError: AuthErrorMessage | null;
  refetch: () => void;

  search: string;
  setSearch: (value: string) => void;
  /** True while the typed term hasn't reached the server yet. */
  searching: boolean;
  sort: DocumentSort;
  setSort: (sort: DocumentSort) => void;
  /** Distinguishes "this org has no documents" from "this search found none". */
  filtered: boolean;

  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;

  /** Warms the detail cache on hover/focus. */
  prefetch: (documentId: string) => void;

  totalCount: number | undefined;
  /** Set once the org is close enough to its ceiling to be worth saying so. */
  quotaWarning: { count: number; limit: number } | null;
  atQuota: boolean;
}

export function useDocumentsScreen(orgId: string): DocumentsScreenModel {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<DocumentSort>("created");

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSearch(search.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [search]);

  const filters = useMemo(
    () => ({ q: debouncedSearch || undefined, sort }),
    [debouncedSearch, sort],
  );

  const query = useDocumentList(orgId, filters);
  const orgDetail = useOrgDetail(orgId);
  const prefetch = usePrefetchDocument(orgId);

  const documents = useMemo(
    () => flattenDocuments(query.data?.pages),
    [query.data?.pages],
  );

  // Destructured so the callback below can depend on these three values rather
  // than on `query`, whose identity changes on every render. Depending on the
  // object made `loadMore` a new function each time, which tore down and rebuilt
  // the list's IntersectionObserver on every render - and re-observing a sentinel
  // that is already on screen fires the callback again.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const loadMore = useCallback(() => {
    // Guarded here rather than at the call site, so an IntersectionObserver that
    // fires twice while a page is in flight can't spend two requests on it.
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const count = orgDetail.data?.documentCount;
  const limit = orgDetail.data?.documentLimit;
  const quotaWarning =
    count !== undefined &&
    limit !== undefined &&
    count >= limit * QUOTA_WARNING_THRESHOLD
      ? { count, limit }
      : null;

  return {
    documents,
    loading: query.isPending,
    loadError: query.error ? documentListErrorMessage(query.error) : null,
    refetch: () => void query.refetch(),

    search,
    setSearch,
    searching: search.trim() !== debouncedSearch,
    sort,
    setSort,
    filtered: debouncedSearch.length > 0,

    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore,

    prefetch,

    totalCount: count,
    quotaWarning,
    atQuota: count !== undefined && limit !== undefined && count >= limit,
  };
}
