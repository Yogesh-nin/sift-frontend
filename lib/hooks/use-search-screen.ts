"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { searchErrorMessage } from "@/lib/search-errors";
import type { SearchHit } from "@/lib/api-types";
import { useSearch } from "./use-search";

/**
 * Everything the search screen does. No JSX.
 *
 * Two decisions live here, and both are departures from the document list's
 * search box that they sit two files away from.
 *
 * **Searching is submitted, not debounced.** The list filter fires on a timer
 * after each keystroke because it is a substring match on a title, where a prefix
 * is a genuinely useful query — "onb" really does narrow towards "onboarding".
 * Semantic search has no such property. "how do I get reim" does not embed to
 * *nearly* the same vector as "how do I get reimbursed"; it embeds to whatever a
 * truncated word means, which is nothing in particular. So a debounced semantic
 * search spends paid model calls — against a 30/minute ceiling — computing
 * answers to questions nobody asked, and shows the user a flickering list of
 * results for fragments. Pressing Enter is the correct interaction for a question
 * and the cheap one, which is a rare alignment.
 *
 * **The query lives in the URL.** Same reasoning as `orgId` being in the route:
 * a search is a place you can be, so it must survive a refresh, be shareable with
 * a colleague, and put the browser's Back button in charge of returning to the
 * previous one. It is also what lets the cache do its job — going back to an
 * earlier search re-reads a cached answer instead of paying for it twice.
 */
export interface SearchScreenModel {
  /** What the input shows — updates on every keystroke. */
  draft: string;
  setDraft: (value: string) => void;
  /** Submits the draft. Trims, and no-ops on an empty box rather than 400ing. */
  submit: () => void;
  clear: () => void;

  /** The query actually searched for — from the URL, not the input. */
  query: string;
  /** True before anyone has searched: the screen's opening state, not an empty result. */
  idle: boolean;

  hits: SearchHit[];
  loading: boolean;
  error: AuthErrorMessage | null;
  retry: () => void;
  /** A search ran and matched nothing — distinct from `idle` and from `error`. */
  empty: boolean;
}

const QUERY_PARAM = "q";

export function useSearchScreen(orgId: string): SearchScreenModel {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.get(QUERY_PARAM) ?? "";

  const [draft, setDraft] = useState(query);

  // The input follows the URL rather than owning it, so Back and Forward move it
  // too — otherwise navigating back would change the results under a box still
  // showing the newer query, and the two would silently disagree.
  //
  // Adjusted *during render* rather than in an effect. This is React's documented
  // way to reset state when a value changes ("You Might Not Need an Effect"), and
  // the difference is visible: an effect would paint one frame with the stale
  // text before correcting it, and the lint rule that rejects it is right to.
  const [urlQuery, setUrlQuery] = useState(query);
  if (urlQuery !== query) {
    setUrlQuery(query);
    setDraft(query);
  }

  const result = useSearch(orgId, query);

  const navigate = (next: string) => {
    const target = next
      ? `${pathname}?${new URLSearchParams({ [QUERY_PARAM]: next }).toString()}`
      : pathname;
    // `push`, not `replace`: each search is a step someone may want to come back
    // from, and the cache makes going back free.
    router.push(target);
  };

  return {
    draft,
    setDraft,
    submit: () => {
      const trimmed = draft.trim();
      // An empty submit is a no-op, not a 400. The backend requires `q`, and
      // hitting Enter on an empty box is a slip rather than a request.
      if (trimmed && trimmed !== query) navigate(trimmed);
    },
    clear: () => {
      setDraft("");
      if (query) navigate("");
    },

    query,
    idle: query.length === 0,

    hits: result.data?.data ?? [],
    // `isFetching` rather than `isPending`: a disabled query is permanently
    // pending, which would leave the idle screen showing a spinner forever.
    loading: result.isFetching,
    error: result.error ? searchErrorMessage(result.error) : null,
    retry: () => void result.refetch(),
    empty:
      query.length > 0 &&
      !result.isFetching &&
      !result.error &&
      result.data?.data.length === 0,
  };
}
