import { api } from "@/lib/api-client";
import type { SearchParams, SearchResults } from "@/lib/api-types";

/**
 * `GET /orgs/:orgId/search` — semantic search over the organization's documents.
 *
 * Names its org in the path like every other org-scoped call, and for a sharper
 * reason than usual: this is the one endpoint that returns the *text* of
 * documents in bulk, so it is the one where a missing tenant filter would leak
 * another company's handbook rather than a row count. The backend re-verifies
 * membership on `:orgId` per request and filters the vector query by it; there is
 * deliberately no variant of this function without an org.
 *
 * Failure modes the screen has to tell apart:
 *
 *   400  empty or over-long `q`, or a `limit` out of range. Reachable by hand-
 *        editing the URL, since `q` lives there
 *   403  not a member of this org — a genuine membership problem, unlike the 403s
 *        on document writes, so the global redirect is correct here
 *   429  30/minute. Each search embeds the query with a paid model, which the
 *        global 100/minute limit does not account for
 *   503  the embedding provider is down, so the query could not be turned into a
 *        vector. **Emphatically not an empty result set** — "nothing matched" and
 *        "we could not look" are different answers and the UI must not merge them
 */
export function search(
  orgId: string,
  { q, limit }: SearchParams,
): Promise<SearchResults> {
  const params = new URLSearchParams({ q });
  if (limit !== undefined) params.set("limit", String(limit));

  return api.get<SearchResults>(`/orgs/${orgId}/search?${params.toString()}`);
}
