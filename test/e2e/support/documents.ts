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
 *    Playwright's glob matches against the URL *including* the query — so the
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
    id: DOCUMENT_ID,
    title: "Onboarding checklist",
    version: 1,
    embeddingStatus: "PENDING",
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

/** `GET /orgs/:orgId` — the counts the overview and quota banner read. */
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
 * `GET /orgs/:orgId/documents` — one page, regardless of query.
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

export const documentsUrl = `/orgs/${ORG_ID}/documents`;
export const documentUrl = `${documentsUrl}/${DOCUMENT_ID}`;
export const editUrl = `${documentUrl}/edit`;
export const newDocumentUrl = `${documentsUrl}/new`;
