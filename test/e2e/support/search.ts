import type { Page } from "@playwright/test";
import { ORG_ID } from "./auth";
import { DOCUMENT_ID } from "./documents";

/**
 * Fixtures and route mocks for the search screen.
 *
 * The route-matching notes in `documents.ts` apply here too, with one addition
 * that is specific to this endpoint: **search is always called with a query
 * string** (`?q=…&limit=20`), because `q` is required. So the pattern always
 * needs its trailing `*`, and there is no bare-path variant to register.
 */

/** One hit, in the backend's shape. Overrides go on the outside. */
export function searchHit(overrides: Record<string, unknown> = {}) {
  return {
    id: "chunk-1",
    // Present in the response and deliberately never rendered — see
    // `search-result.tsx`. Kept in the fixture so a spec can prove that.
    score: 0.7311,
    chunkIndex: 2,
    content:
      "Employee Handbook › Leave\n\nStaff expecting a child may take up to 26 weeks away from work at full pay.",
    tokenCount: 42,
    document: {
      id: DOCUMENT_ID,
      title: "Employee Handbook",
      stale: false,
    },
    ...overrides,
  };
}

/**
 * `GET /orgs/:orgId/search` — a ranked page.
 *
 * `nextCursor` is hard-coded `null` rather than parameterised, because that is
 * what the endpoint always returns: search does not paginate, and a fixture that
 * offered a cursor would let a spec assert a behaviour the API cannot produce.
 */
export async function mockSearch(page_: Page, hits: unknown[]) {
  await page_.route(`**/api/v1/orgs/${ORG_ID}/search?*`, (route) =>
    route.fulfill({ json: { data: hits, nextCursor: null } }),
  );
}

/** `GET /orgs/:orgId/search` failing in the backend's error envelope. */
export async function mockSearchFailure(
  page_: Page,
  { status, message }: { status: number; message: string },
) {
  await page_.route(`**/api/v1/orgs/${ORG_ID}/search?*`, (route) =>
    route.fulfill({
      status,
      json: { statusCode: status, message, error: "Error" },
    }),
  );
}

/** Records every search URL the screen requests, to count and inspect them. */
export async function recordSearches(page_: Page): Promise<string[]> {
  const calls: string[] = [];

  await page_.route(`**/api/v1/orgs/${ORG_ID}/search?*`, (route) => {
    calls.push(route.request().url());
    return route.fulfill({ json: { data: [], nextCursor: null } });
  });

  return calls;
}

export const searchUrl = `/orgs/${ORG_ID}/search`;
