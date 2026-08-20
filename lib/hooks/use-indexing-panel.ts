"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import {
  documentChunksErrorMessage,
  documentReembedErrorMessage,
} from "@/lib/document-errors";
import { EMBEDDING_COPY, isEmbeddingInFlight } from "@/lib/embedding";
import { queryKeys } from "@/lib/query-keys";
import type { DocumentChunks, EmbeddingStatus } from "@/lib/api-types";
import { useDocumentChunks } from "./use-documents";
import { useReembedDocument } from "./use-document-mutations";

/**
 * Everything the indexing panel does. No JSX.
 *
 * `status` and `canReembed` arrive as arguments rather than being fetched here,
 * because the screen above already holds the document and the viewer's role -
 * re-deriving them would mean a second `/auth/me` observer and a second source of
 * truth for the same field, which is exactly how two parts of one screen end up
 * disagreeing about whether a document is indexed.
 */
export interface IndexingPanelModel {
  status: EmbeddingStatus;
  headline: string;
  detail: string;
  /** The status will change on its own - the panel says so, and something is polling. */
  inFlight: boolean;

  expanded: boolean;
  toggle: () => void;

  chunks: DocumentChunks | undefined;
  chunksLoading: boolean;
  chunksError: AuthErrorMessage | null;
  /** The listed chunks describe older content than the document now holds. */
  stale: boolean;

  canReembed: boolean;
  reembed: () => void;
  reembedding: boolean;
  reembedError: AuthErrorMessage | null;

  refresh: () => void;
}

export function useIndexingPanel(
  orgId: string,
  documentId: string,
  { status, canReembed }: { status: EmbeddingStatus; canReembed: boolean },
): IndexingPanelModel {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);

  const chunksQuery = useDocumentChunks(orgId, documentId, {
    enabled: expanded,
  });
  const reembedMutation = useReembedDocument(orgId, documentId);

  /**
   * Manual catch-up, for when polling has given up.
   *
   * It has to exist: the backend can run with its embedding worker disabled, in
   * which case `PENDING` is permanent and `lib/embedding.ts` stops asking after
   * five minutes rather than hammering the API forever. This is the click that
   * costs.
   *
   * One invalidation covers both queries - the chunk key is nested under the
   * document key, so the prefix match catches it without naming it.
   */
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.document(orgId, documentId),
    });
  }, [queryClient, orgId, documentId]);

  const copy = EMBEDDING_COPY[status];

  return {
    status,
    headline: copy.headline,
    detail: copy.detail,
    inFlight: isEmbeddingInFlight(status),

    expanded,
    toggle: () => setExpanded((open) => !open),

    chunks: chunksQuery.data,
    // `isPending` stays true forever while `enabled` is false, so a collapsed
    // panel would report itself as perpetually loading. Fetching is the honest
    // signal here.
    chunksLoading: chunksQuery.isFetching && chunksQuery.data === undefined,
    chunksError: chunksQuery.error
      ? documentChunksErrorMessage(chunksQuery.error)
      : null,
    // Read off the chunk response rather than compared here: staleness is the
    // backend's comparison of two content hashes, and the frontend holds neither.
    stale: chunksQuery.data?.stale ?? false,

    canReembed,
    reembed: () => reembedMutation.mutate(),
    reembedding: reembedMutation.isPending,
    reembedError: reembedMutation.error
      ? documentReembedErrorMessage(reembedMutation.error)
      : null,

    refresh,
  };
}
