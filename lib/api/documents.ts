import { api } from "@/lib/api-client";
import type {
  CreateDocumentPayload,
  Document,
  DocumentChunks,
  ListDocumentsParams,
  OrgDetail,
  PaginatedDocuments,
  ReembedResponse,
  UpdateDocumentPayload,
} from "@/lib/api-types";

/**
 * The document endpoints, as plain functions. No React, no navigation.
 *
 * Every one of them names its org in the path, because the backend re-verifies
 * membership against `:orgId` on every request and refuses to trust an ambient
 * context. There is deliberately no parameterless variant of any of these.
 *
 * Note the shape of the failure modes these produce, since the screens above them
 * have to tell the difference:
 *
 *   404  the document isn't in *this* org - which is also the answer for one that
 *        belongs to another tenant, so a 404 reveals nothing about other orgs
 *   403  you can read it but didn't write it, and aren't an admin. NOT a
 *        membership problem, so it must not reach the global 403 → /orgs redirect
 *   409  someone saved while you were editing (see `updateDocument`)
 *   402  the organization is at its document ceiling
 */

/** Builds `?a=b` while dropping absent values, so `?cursor=undefined` never happens. */
function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

/**
 * GET /orgs/:orgId/documents - one page, newest first.
 *
 * `content` is omitted from every entry. Follow `nextCursor` to walk pages; a
 * full page does not imply another one exists.
 */
export function listDocuments(
  orgId: string,
  params: ListDocumentsParams = {},
): Promise<PaginatedDocuments> {
  return api.get<PaginatedDocuments>(
    `/orgs/${orgId}/documents${queryString({ ...params })}`,
  );
}

/** GET /orgs/:orgId/documents/:documentId - the document, including its body. */
export function getDocument(
  orgId: string,
  documentId: string,
): Promise<Document> {
  return api.get<Document>(`/orgs/${orgId}/documents/${documentId}`);
}

/** POST /orgs/:orgId/documents - any member may create. 402 once the org is at its limit. */
export function createDocument(
  orgId: string,
  payload: CreateDocumentPayload,
): Promise<Document> {
  return api.post<Document>(`/orgs/${orgId}/documents`, payload);
}

/**
 * PATCH /orgs/:orgId/documents/:documentId - author, or any admin/owner.
 *
 * **`version` is the version you read**, and sending it is not optional. If
 * someone else saved in the meantime this is a 409 carrying
 * `details.currentVersion` - which must be surfaced to the person editing, never
 * resolved by retrying with the fresh version. An automatic retry is precisely
 * the lost update the backend's compare-and-swap exists to prevent.
 */
export function updateDocument(
  orgId: string,
  documentId: string,
  payload: UpdateDocumentPayload,
): Promise<Document> {
  return api.patch<Document>(
    `/orgs/${orgId}/documents/${documentId}`,
    payload,
  );
}

/**
 * DELETE /orgs/:orgId/documents/:documentId - author, or any admin/owner.
 *
 * Permanent. There is no trash and no restore endpoint, which is why the UI
 * confirms first and offers no "undo" afterwards - an undo affordance here would
 * be a lie.
 */
export function deleteDocument(
  orgId: string,
  documentId: string,
): Promise<void> {
  return api.delete<void>(`/orgs/${orgId}/documents/${documentId}`);
}

/**
 * GET /orgs/:orgId/documents/:documentId/chunks - how it was split for embedding.
 *
 * Readable by **any member**, unlike every other route in this file that touches
 * a single document: it only re-presents content the caller can already fetch in
 * full, so the author-or-admin rule would buy nothing. Not paginated, and the
 * vectors are never returned.
 *
 * Potentially a large response - a maximum-length document is a couple of hundred
 * chunks, each carrying its full text - which is why the panel above this only
 * asks for it once someone opens the disclosure.
 */
export function getDocumentChunks(
  orgId: string,
  documentId: string,
): Promise<DocumentChunks> {
  return api.get<DocumentChunks>(
    `/orgs/${orgId}/documents/${documentId}/chunks`,
  );
}

/**
 * POST /orgs/:orgId/documents/:documentId/reembed - author, or any admin/owner.
 *
 * The same permission rule as editing, because re-embedding is a consequence of
 * writing. Answers **202, not 200**: the job is queued, and the only way to learn
 * that it landed is to poll (see `lib/embedding.ts`).
 *
 * It exists mainly to rescue a `FAILED` document. That state is terminal - the
 * backend's reconciler will not retry it - so without this, the only route back
 * would be editing content you did not want to change.
 *
 * A **409** means the document is being embedded right now. It is not a failure
 * worth alarming anyone about, and it cannot wedge: a worker that dies mid-job
 * has its document released back to `PENDING` by the reconciler.
 */
export function reembedDocument(
  orgId: string,
  documentId: string,
): Promise<ReembedResponse> {
  return api.post<ReembedResponse>(
    `/orgs/${orgId}/documents/${documentId}/reembed`,
  );
}

/**
 * GET /orgs/:orgId - the organization with its counts.
 *
 * Lives here rather than in `api/orgs.ts` because the only reason it exists is
 * `documentCount` and `documentLimit`: the document list is keyset-paginated, so
 * a client holds one page and can never total it, and the limit is what lets the
 * UI warn before a create 402s instead of after.
 */
export function getOrgDetail(orgId: string): Promise<OrgDetail> {
  return api.get<OrgDetail>(`/orgs/${orgId}`);
}
