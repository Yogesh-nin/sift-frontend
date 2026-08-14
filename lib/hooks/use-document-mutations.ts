"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createDocument,
  deleteDocument,
  reembedDocument,
  updateDocument,
} from "@/lib/api/documents";
import { queryKeys } from "@/lib/query-keys";
import type {
  CreateDocumentPayload,
  Document,
  DocumentChunks,
  ReembedResponse,
  UpdateDocumentPayload,
} from "@/lib/api-types";

/**
 * Writes for the document screens.
 *
 * Two things are load-bearing across all three:
 *
 * **`skipForbiddenRedirect`.** A 403 from these routes means "you can read this
 * document but didn't write it, and you're not an admin" — a fact about one
 * document, not about membership. Letting it reach the global 403 handler would
 * send a legitimate member to the org picker for clicking Edit on a colleague's
 * page. Their 401s still redirect to /login, which is why this is the narrow flag
 * and not `skipAuthRedirect`.
 *
 * **Nothing here is optimistic.** Documents have a server-assigned `version` that
 * the next save depends on, so a locally-invented result would hand the editor a
 * version the server never issued — and the next PATCH would 409 against a
 * conflict that doesn't exist. Delete isn't optimistic either, for a different
 * reason: there's no restore endpoint, so a row that vanished and came back would
 * be the only "undo" the product has, and it would be an accident.
 */

/**
 * POST /orgs/:orgId/documents.
 *
 * Seeds the detail cache from the response so navigating to the new document
 * paints immediately, then invalidates the lists — which cannot be patched in
 * place, because where the new row belongs depends on the sort and filters of
 * every cached list, and the cursor walk that produced them.
 */
export function useCreateDocument(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateDocumentPayload) =>
      createDocument(orgId, payload),
    onSuccess: (document: Document) => {
      queryClient.setQueryData(
        queryKeys.document(orgId, document.id),
        document,
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents(orgId),
      });
      // The count on the org overview, and the quota headroom.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.orgDetail(orgId),
      });
    },
    meta: { skipForbiddenRedirect: true },
  });
}

/**
 * PATCH /orgs/:orgId/documents/:documentId.
 *
 * The response is the authoritative post-save document — including the
 * incremented `version` the *next* save must send — so it is written straight
 * into the cache rather than invalidated and re-fetched. An editor that stayed
 * open on a stale version would 409 on its own next save.
 *
 * A 409 out of here is deliberately not handled: it is the caller's to surface,
 * because only the person with unsaved text in front of them can decide what to
 * do about it. Retrying automatically with the fresh version would reintroduce
 * exactly the lost update the backend's compare-and-swap exists to prevent.
 */
export function useUpdateDocument(orgId: string, documentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateDocumentPayload) =>
      updateDocument(orgId, documentId, payload),
    onSuccess: (document: Document) => {
      queryClient.setQueryData(queryKeys.document(orgId, documentId), document);
      // The title and `updatedAt` may have changed, and under `?sort=updated` the
      // row's position has too.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents(orgId),
      });
    },
    meta: { skipForbiddenRedirect: true },
  });
}

/**
 * POST /orgs/:orgId/documents/:documentId/reembed.
 *
 * The one write here that *is* safe to reflect locally, and the exception proves
 * the rule at the top of this file: the response carries no `version` and invents
 * nothing — `embeddingStatus: "PENDING"` is a fact the server has already
 * committed, arriving in a 202. Writing it into the cache immediately matters
 * beyond the visible feedback, because the polling in `use-documents.ts` keys off
 * exactly that field: without the patch, nothing would be in flight, nothing
 * would poll, and the queued work would land invisibly.
 *
 * The chunk listing is patched rather than dropped. Those chunks are still the
 * truth about the *last* successful embedding, and clearing them would replace a
 * useful panel with an empty one for the couple of seconds this takes.
 */
export function useReembedDocument(orgId: string, documentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => reembedDocument(orgId, documentId),
    onSuccess: ({ embeddingStatus }: ReembedResponse) => {
      queryClient.setQueryData(
        queryKeys.document(orgId, documentId),
        (current: Document | undefined) =>
          current ? { ...current, embeddingStatus } : current,
      );
      queryClient.setQueryData(
        queryKeys.documentChunks(orgId, documentId),
        (current: DocumentChunks | undefined) =>
          current ? { ...current, embeddingStatus } : current,
      );
      // The row's badge in every cached list — each filter/sort combination is
      // its own entry, so this is a prefix match narrowed by predicate rather
      // than one key. The predicate is what keeps the detail and chunk entries
      // out: both were just written above with this same fact, and refetching
      // them here would race those writes for no new information.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents(orgId),
        predicate: (query) => query.queryKey[3] === "list",
      });
    },
    meta: { skipForbiddenRedirect: true },
  });
}

/**
 * DELETE /orgs/:orgId/documents/:documentId.
 *
 * Permanent, with no trash and no restore endpoint — which is why the caller
 * confirms first and offers no undo afterwards. `removeQueries` rather than
 * `invalidateQueries` for the detail entry: invalidating would re-fetch an id
 * that is now a 404, and the user would watch an error appear on a page they
 * are already navigating away from.
 */
export function useDeleteDocument(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (documentId: string) => deleteDocument(orgId, documentId),
    onSuccess: (_result, documentId) => {
      queryClient.removeQueries({
        queryKey: queryKeys.document(orgId, documentId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents(orgId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.orgDetail(orgId),
      });
    },
    meta: { skipForbiddenRedirect: true },
  });
}
