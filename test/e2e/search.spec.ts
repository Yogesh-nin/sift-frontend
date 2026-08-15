import { expect, test, type Page } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import { ORG_ID, ORG_NAME } from "./support/orgs";
import {
  mockDocumentList,
  mockOrgCounts,
  page as pageOf,
} from "./support/documents";
import {
  mockSearch,
  mockSearchFailure,
  recordSearches,
  searchHit,
  searchUrl,
} from "./support/search";

/**
 * The search screen.
 *
 * UI-level against mocked responses, like the rest of this suite — the backend
 * repo proves the API contract, including the tenant isolation that matters most,
 * and the cases worth testing here are about what the *interface* claims.
 *
 * Three of these are claims rather than test names, and each is a way this screen
 * could be wrong while looking perfectly fine:
 *
 *   - **a 503 must never render as "nothing matched".** The embedding provider
 *     being down means the search did not happen. Showing the empty state would
 *     tell someone their organization has nothing written about the thing they
 *     asked for, which may be the exact opposite of the truth.
 *   - **typing must not search.** Every search is a paid model call behind a
 *     30/minute limit, and a prefix of a question doesn't embed to anything
 *     meaningful. The screen submits.
 *   - **the similarity score must not reach the screen.** It carries no absolute
 *     meaning — the backend measured a correct hit below an incorrect one from a
 *     different query — so rendering it as a confidence would invent information.
 */

async function signedIn(page: Page) {
  await page.goto("/login");
  await seedSession(page);
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        ...CURRENT_USER,
        memberships: [{ role: "MEMBER", org: { id: ORG_ID, name: ORG_NAME } }],
      },
    }),
  );
  await mockOrgsLanding(page, {
    orgs: [
      {
        id: ORG_ID,
        name: ORG_NAME,
        createdAt: CURRENT_USER.createdAt,
        updatedAt: CURRENT_USER.createdAt,
        role: "MEMBER",
      },
    ],
  });
  await mockOrgCounts(page);
}

test.describe("searching", () => {
  test("is reachable from the rail by any member", async ({ page }) => {
    await signedIn(page);
    await mockSearch(page, []);
    // The documents screen is only the starting point, but it fetches its own
    // list on arrival — unmocked, that 401s and bounces the session to /login.
    await mockDocumentList(page, pageOf([]));
    await page.goto(`/orgs/${ORG_ID}/documents`);

    // MEMBER, not owner: search is gated on membership alone, so the rail must
    // not hide it the way it hides Settings.
    await page
      .getByRole("navigation", { name: "Organization sections" })
      .getByRole("link", { name: "Search" })
      .click();

    await expect(page).toHaveURL(new RegExp(`/orgs/${ORG_ID}/search$`));
    await expect(page.getByRole("heading", { name: "Search" })).toBeVisible();
  });

  test("asks nothing of the server until a search is submitted", async ({
    page,
  }) => {
    await signedIn(page);
    const calls = await recordSearches(page);
    await page.goto(searchUrl);

    await page.getByRole("searchbox", { name: "Search documents" }).fill("parental leave");
    // Long enough that any debounce would have fired by now.
    await page.waitForTimeout(1_000);

    expect(calls).toHaveLength(0);
  });

  test("searches on submit, and puts the query in the URL", async ({ page }) => {
    await signedIn(page);
    const calls = await recordSearches(page);
    await page.goto(searchUrl);

    await page
      .getByRole("searchbox", { name: "Search documents" })
      .fill("how long is parental leave");
    await page.getByRole("button", { name: "Search" }).click();

    // In the address, so the search survives a refresh and can be shared.
    await expect(page).toHaveURL(/q=how\+long\+is\+parental\+leave/);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("q=how+long+is+parental+leave");
  });

  test("runs the search in the address on load", async ({ page }) => {
    await signedIn(page);
    await mockSearch(page, [searchHit()]);
    await page.goto(`${searchUrl}?q=parental+leave`);

    await expect(
      page.getByRole("searchbox", { name: "Search documents" }),
    ).toHaveValue("parental leave");
    await expect(
      page.getByRole("link", { name: "Employee Handbook" }),
    ).toBeVisible();
  });

  test("shows the matching passage, its heading trail, and a link to the document", async ({
    page,
  }) => {
    await signedIn(page);
    await mockSearch(page, [searchHit()]);
    await page.goto(`${searchUrl}?q=parental+leave`);

    // The breadcrumb is split out of the chunk text rather than left inline.
    await expect(page.getByText("Employee Handbook › Leave")).toBeVisible();
    await expect(
      page.getByText(/Staff expecting a child may take up to 26 weeks/),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Employee Handbook/ }),
    ).toHaveAttribute("href", `/orgs/${ORG_ID}/documents/doc-1`);
  });

  test("never renders the similarity score", async ({ page }) => {
    await signedIn(page);
    await mockSearch(page, [searchHit({ score: 0.7311 })]);
    await page.goto(`${searchUrl}?q=parental+leave`);

    await expect(page.getByText("Employee Handbook › Leave")).toBeVisible();

    // Not as a number, and not as a percentage. The score is real but carries no
    // absolute meaning, so any rendering of it would be a confidence we invented.
    const body = await page.locator("body").innerText();
    expect(body).not.toContain("0.73");
    expect(body).not.toContain("73%");
  });

  test("marks a hit whose document changed after it was indexed", async ({
    page,
  }) => {
    await signedIn(page);
    await mockSearch(page, [
      searchHit({
        document: { id: "doc-1", title: "Employee Handbook", stale: true },
      }),
    ]);
    await page.goto(`${searchUrl}?q=parental+leave`);

    // Shown rather than hidden — with the caveat attached, because the passage is
    // the previous wording.
    await expect(page.getByText("May be out of date")).toBeVisible();
    await expect(page.getByText("Employee Handbook › Leave")).toBeVisible();
  });

  test("offers no way to page beyond the ranked results", async ({ page }) => {
    await signedIn(page);
    await mockSearch(page, [searchHit(), searchHit({ id: "chunk-2" })]);
    await page.goto(`${searchUrl}?q=parental+leave`);

    await expect(page.getByText(/2 passages for/)).toBeVisible();
    // `nextCursor` is always null: a "load more" here could never fire.
    await expect(
      page.getByRole("button", { name: /load more/i }),
    ).toHaveCount(0);
  });
});

test.describe("when there is nothing to show", () => {
  test("distinguishes not having searched from having found nothing", async ({
    page,
  }) => {
    await signedIn(page);
    await mockSearch(page, []);
    await page.goto(searchUrl);

    await expect(
      page.getByText("Search across everything written here"),
    ).toBeVisible();
    await expect(page.getByText(/Nothing matched/)).toHaveCount(0);
  });

  test("explains an empty result, including that indexing lags a save", async ({
    page,
  }) => {
    await signedIn(page);
    await mockSearch(page, []);
    await page.goto(`${searchUrl}?q=holiday+policy`);

    // Regex rather than a literal: the copy uses typographic quotes, and a test
    // asserting straight ones fails for a reason that has nothing to do with search.
    await expect(page.getByText(/Nothing matched .holiday policy./)).toBeVisible();
    await expect(page.getByText(/may not be indexed yet/)).toBeVisible();
    // The fallback for the thing semantic search is worst at: an exact string.
    await expect(
      page.getByRole("link", { name: "Filter documents by title" }),
    ).toBeVisible();
  });

  test("a provider outage is reported as a failure, never as an empty result", async ({
    page,
  }) => {
    await signedIn(page);
    await mockSearchFailure(page, {
      status: 503,
      message: "Embedding provider unavailable",
    });
    await page.goto(`${searchUrl}?q=parental+leave`);

    await expect(
      page.getByText("Search is temporarily unavailable"),
    ).toBeVisible();
    // The distinction this whole test exists for.
    await expect(page.getByText(/Nothing matched/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("says searching is rate limited, rather than blaming the attempt", async ({
    page,
  }) => {
    await signedIn(page);
    await mockSearchFailure(page, {
      status: 429,
      message: "ThrottlerException: Too Many Requests",
    });
    await page.goto(`${searchUrl}?q=parental+leave`);

    await expect(page.getByText("Too many searches")).toBeVisible();
  });
});
