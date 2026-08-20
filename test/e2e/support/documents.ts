import type { Page } from "@playwright/test";
import { CURRENT_USER, ORG_ID } from "./auth";

/**
 * Fixtures and route mocks for the document screens.
 *
 * Route-matching notes that bite here, on top of the ones in `orgs.ts`:
 *
 * 1. `**​/api/v1/orgs/<id>/documents` matches the list and **not** the detail.
 *    `**​/api/v1/orgs/<id>/documents/*` is the opposite. Always two routes.
 * 2. The list is called with a query string (`?limit=20&sort=created`), and
 *    Playwright's glob matches against the URL *including* the query - so the
 *    list pattern needs a trailing `*` to survive it.
 * 3. Playwright tries handlers in **reverse** registration order, so a spec that
 *    wants a narrower answer registers it *after* the shared mock.
 */

export const DOCUMENT_ID = "doc-1";

export const AUTHOR = {
  id: CURRENT_USER.id,
  name: CURRENT_USER.name,
  email: CURRENT_USER.email,
};

export const OTHER_PERSON = {
  id: "user-2",
  name: "Bob",
  email: "bob@example.com",
};

export function documentSummary(overrides: Record<string, unknown> = {}) {
  return {
    // `READY` is the default because it is the resting state of a working
    // document, and because anything else makes the screen *poll* - every spec
    // that doesn't care about indexing would otherwise fire background requests
    // for its whole duration. Specs about M3 set this explicitly.
    embeddingStatus: "READY",
    id: DOCUMENT_ID,
    title: "Onboarding checklist",
    version: 1,
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-01T10:00:00.000Z",
    createdBy: AUTHOR,
    updatedBy: null,
    ...overrides,
  };
}

export function documentDetail(overrides: Record<string, unknown> = {}) {
  return {
    ...documentSummary(),
    content: "# Onboarding\n\nFirst, request access.",
    ...overrides,
  };
}

/** The paginated envelope. `nextCursor: null` means this was the last page. */
export function page(
  data: unknown[],
  nextCursor: string | null = null,
): { data: unknown[]; nextCursor: string | null } {
  return { data, nextCursor };
}

/** `GET /orgs/:orgId` - the counts the overview and quota banner read. */
export async function mockOrgCounts(
  page_: Page,
  {
    documentCount = 1,
    documentLimit = 1000,
  }: { documentCount?: number; documentLimit?: number } = {},
) {
  await page_.route(`**/api/v1/orgs/${ORG_ID}`, (route) =>
    route.fulfill({
      json: {
        id: ORG_ID,
        name: "Alice's Organization",
        plan: "free",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        memberCount: 2,
        documentCount,
        documentLimit,
      },
    }),
  );
}

/**
 * `GET /orgs/:orgId/documents` - one page, regardless of query.
 *
 * The trailing `*` in the pattern is load-bearing: the hook always sends
 * `?limit=…&sort=…`, and a pattern without it matches nothing.
 */
export async function mockDocumentList(page_: Page, body: unknown) {
  await page_.route(`**/api/v1/orgs/${ORG_ID}/documents?*`, (route) =>
    route.fulfill({ json: body }),
  );
  // The very first request has no query string at all only if the hook stops
  // sending defaults; keep both so the fixture doesn't depend on that.
  await page_.route(`**/api/v1/orgs/${ORG_ID}/documents`, (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: body })
      : route.fallback(),
  );
}

/** `GET /orgs/:orgId/documents/:documentId`. */
export async function mockDocumentDetail(page_: Page, document: unknown) {
  await page_.route(
    `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
    (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ json: document })
        : route.fallback(),
  );
}

/**
 * `GET /orgs/:orgId/documents/:documentId/chunks` - the indexing panel's listing.
 *
 * Registered separately from `mockDocumentDetail` because the detail pattern
 * (`.../documents/doc-1`) does **not** match this URL - the trailing `/chunks`
 * segment puts it outside the glob. See note 1 at the top of this file.
 */
export async function mockDocumentChunks(
  page_: Page,
  {
    chunks = [],
    embeddingStatus = "READY",
    stale = false,
  }: {
    chunks?: { content: string; tokenCount: number }[];
    embeddingStatus?: string;
    stale?: boolean;
  } = {},
) {
  await page_.route(
    `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}/chunks`,
    (route) =>
      route.fulfill({
        json: {
          documentId: DOCUMENT_ID,
          embeddingStatus,
          stale,
          chunkCount: chunks.length,
          totalTokens: chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
          data: chunks.map((chunk, index) => ({
            id: `chunk-${index}`,
            chunkIndex: index,
            createdAt: "2026-08-01T10:00:05.000Z",
            ...chunk,
          })),
        },
      }),
  );
}

/**
 * `GET /orgs/:orgId/documents/:documentId` answering differently each call.
 *
 * The only way to test the poll: the screen learns about an embedding landing by
 * asking again, so a fixture that always answers the same thing can only ever
 * prove that it *didn't* transition. The last entry is repeated once the list
 * runs out, so a spec doesn't have to guess how many polls will happen.
 */
export async function mockDocumentDetailSequence(
  page_: Page,
  documents: unknown[],
) {
  let call = 0;

  await page_.route(
    `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
    (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const body = documents[Math.min(call, documents.length - 1)];
      call += 1;
      return route.fulfill({ json: body });
    },
  );
}

/** An error in the backend's envelope, optionally with the opt-in `details`. */
export async function mockDocumentFailure(
  page_: Page,
  {
    url,
    method,
    status,
    message,
    details,
  }: {
    url: string;
    method: string;
    status: number;
    message: string;
    details?: Record<string, unknown>;
  },
) {
  await page_.route(url, (route) =>
    route.request().method() === method
      ? route.fulfill({
          status,
          json: {
            statusCode: status,
            message,
            error: "Error",
            ...(details ? { details } : {}),
          },
        })
      : route.fallback(),
  );
}

/** `POST /orgs/:orgId/documents/:documentId/reembed` - the 202 acknowledgement. */
export async function mockReembed(page_: Page) {
  await page_.route(
    `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}/reembed`,
    (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 202,
            json: { documentId: DOCUMENT_ID, embeddingStatus: "PENDING" },
          })
        : route.fallback(),
  );
}

export const documentsUrl = `/orgs/${ORG_ID}/documents`;
export const documentUrl = `${documentsUrl}/${DOCUMENT_ID}`;
export const editUrl = `${documentUrl}/edit`;
export const newDocumentUrl = `${documentsUrl}/new`;
