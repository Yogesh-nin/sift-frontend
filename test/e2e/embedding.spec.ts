import { expect, test, type Page } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import { ORG_ID, ORG_NAME } from "./support/orgs";
import {
  DOCUMENT_ID,
  documentDetail,
  documentsUrl,
  documentSummary,
  documentUrl,
  mockDocumentChunks,
  mockDocumentDetail,
  mockDocumentDetailSequence,
  mockDocumentFailure,
  mockDocumentList,
  mockOrgCounts,
  mockReembed,
  OTHER_PERSON,
  page as pageOf,
} from "./support/documents";

/**
 * M3 — the embedding pipeline, as the frontend experiences it.
 *
 * Everything here follows from one fact about the backend: **indexing is
 * asynchronous with no push channel.** A document is saved, a worker embeds it a
 * second or two later, and the browser is told nothing. So the claims worth
 * asserting are about what the UI does in the absence of a notification:
 *
 *   - a document that is mid-flight is *polled*, and the screen updates itself
 *     when the status lands. This is the one behaviour that cannot be proved by a
 *     fixture that always answers the same thing — hence `mockDocumentDetailSequence`.
 *   - a document that has settled (`READY`/`FAILED`) is **not** polled. `FAILED`
 *     is terminal in the backend, and polling it would be an infinite request
 *     loop waiting for a retry that the reconciler has explicitly declined to do.
 *   - the chunk listing costs a request only when someone opens it.
 *   - a 409 on re-embed is not a failure. It means a worker is on it already.
 */

async function signedIn(
  page: Page,
  { role = "OWNER" }: { role?: string } = {},
) {
  await page.goto("/login");
  await seedSession(page);
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        ...CURRENT_USER,
        memberships: [{ role, org: { id: ORG_ID, name: ORG_NAME } }],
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
        role,
      },
    ],
  });
  await mockOrgCounts(page);
}

test.describe("indexing state", () => {
  test("an indexed document says so, and its list row stays quiet", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail());
    await page.goto(documentUrl);

    await expect(page.getByRole("heading", { name: "Indexed" })).toBeVisible();
    // The badge is deliberately absent for READY: once the pipeline works that is
    // every row, and a badge on every row is what teaches people to ignore the
    // one that matters. Asserted on the row rather than the page, because the
    // panel's own heading and its live region both legitimately say "Indexed".
    await expect(
      page.getByRole("link", { name: /Onboarding checklist/ }),
    ).not.toContainText("Indexed");
  });

  test("a pending document is badged in the list and explained on its page", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(
      page,
      pageOf([documentSummary({ embeddingStatus: "PENDING" })]),
    );
    await mockDocumentDetail(page, documentDetail({ embeddingStatus: "PENDING" }));
    await page.goto(documentsUrl);

    await expect(page.getByText("Not indexed yet")).toBeVisible();

    await page.getByRole("link", { name: /Onboarding checklist/ }).click();
    await expect(
      page.getByRole("heading", { name: "Waiting to be indexed" }),
    ).toBeVisible();
  });

  test("polling carries the screen from pending to indexed with no interaction", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(
      page,
      pageOf([documentSummary({ embeddingStatus: "READY" })]),
    );
    // Three answers: the poll is what moves the screen, not a reload and not a
    // click. The last is repeated for any further polls.
    await mockDocumentDetailSequence(page, [
      documentDetail({ embeddingStatus: "PENDING" }),
      documentDetail({ embeddingStatus: "PROCESSING" }),
      documentDetail({ embeddingStatus: "READY" }),
    ]);
    await page.goto(documentUrl);

    await expect(
      page.getByRole("heading", { name: "Waiting to be indexed" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indexing now" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indexed" })).toBeVisible();
  });

  test("a failed document is calm about it, and offers a retry", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail({ embeddingStatus: "FAILED" }));
    await page.goto(documentUrl);

    await expect(
      page.getByRole("heading", { name: "Indexing failed" }),
    ).toBeVisible();
    // The claim the copy has to make: nothing was lost. A failed embedding is a
    // missing index, not a missing document.
    await expect(page.getByText(/document itself is safe/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Try indexing again" }),
    ).toBeVisible();
  });

  test("a settled document is not polled", async ({ page }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));

    let detailRequests = 0;
    await page.route(`**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`, (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      detailRequests += 1;
      return route.fulfill({ json: documentDetail({ embeddingStatus: "FAILED" }) });
    });

    await page.goto(documentUrl);
    await expect(
      page.getByRole("heading", { name: "Indexing failed" }),
    ).toBeVisible();

    const afterLoad = detailRequests;
    // Comfortably longer than the fastest poll rung (2s). FAILED is terminal in
    // the backend — the reconciler never retries it — so asking again would be a
    // request loop waiting for something that has decided not to happen.
    await page.waitForTimeout(6_000);
    expect(detailRequests).toBe(afterLoad);
  });
});

test.describe("what was indexed", () => {
  test("chunks are fetched only when the disclosure is opened", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail());

    let chunkRequests = 0;
    await page.route(
      `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}/chunks`,
      (route) => {
        chunkRequests += 1;
        return route.fulfill({
          json: {
            documentId: DOCUMENT_ID,
            embeddingStatus: "READY",
            stale: false,
            chunkCount: 1,
            totalTokens: 312,
            data: [
              {
                id: "chunk-0",
                chunkIndex: 0,
                content: "Onboarding › Access\n\nFirst, request access.",
                tokenCount: 312,
                createdAt: "2026-08-01T10:00:05.000Z",
              },
            ],
          },
        });
      },
    );

    await page.goto(documentUrl);
    await expect(page.getByRole("heading", { name: "Indexed" })).toBeVisible();
    // A maximum-length document is a couple of hundred chunks of full prose.
    // Closed, this panel must cost nothing.
    expect(chunkRequests).toBe(0);

    await page.getByRole("button", { name: /what was indexed/ }).click();
    await expect(page.getByText("1 section · about 312 tokens")).toBeVisible();
    expect(chunkRequests).toBe(1);
  });

  test("shows the exact embedded text, heading path and all, unformatted", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail());
    await mockDocumentChunks(page, {
      chunks: [
        { content: "Handbook › Payroll\n\n# Pay dates", tokenCount: 120 },
        { content: "Handbook › Payroll\n\nExpenses are reimbursed.", tokenCount: 90 },
      ],
    });
    await page.goto(documentUrl);
    await page.getByRole("button", { name: /what was indexed/ }).click();

    await expect(page.getByText("2 sections · about 210 tokens")).toBeVisible();
    await expect(page.getByText("Handbook › Payroll")).toHaveCount(2);
    // The point of this panel is the *string that became a vector*, so `# Pay
    // dates` must appear as typed. Rendered as markdown it would be a heading and
    // the syntax — the thing being inspected — would be gone.
    await expect(page.getByText("# Pay dates")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Pay dates" }),
    ).toBeHidden();
  });

  test("says when the listed sections describe older content", async ({ page }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail({ embeddingStatus: "READY" }));
    await mockDocumentChunks(page, {
      stale: true,
      chunks: [{ content: "The previous wording.", tokenCount: 40 }],
    });
    await page.goto(documentUrl);
    await page.getByRole("button", { name: /what was indexed/ }).click();

    await expect(page.getByText(/earlier version/)).toBeVisible();
  });
});

test.describe("re-indexing", () => {
  test("re-indexing flips the document into pending and starts polling", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetailSequence(page, [
      documentDetail({ embeddingStatus: "FAILED" }),
      documentDetail({ embeddingStatus: "READY" }),
    ]);
    await mockReembed(page);
    await page.goto(documentUrl);

    await page.getByRole("button", { name: "Try indexing again" }).click();

    // The 202 says PENDING. That patch is not cosmetic: the poll keys off exactly
    // this field, so without it the queued work would land invisibly.
    await expect(
      page.getByRole("heading", { name: "Waiting to be indexed" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indexed" })).toBeVisible();
  });

  test("a member who didn't write the document gets no re-index button", async ({
    page,
  }) => {
    await signedIn(page, { role: "MEMBER" });
    await mockDocumentList(
      page,
      pageOf([documentSummary({ createdBy: OTHER_PERSON })]),
    );
    await mockDocumentDetail(
      page,
      documentDetail({ createdBy: OTHER_PERSON, embeddingStatus: "FAILED" }),
    );
    await page.goto(documentUrl);

    // The panel is still readable by any member — it only re-presents content
    // they can already fetch. It is the *action* that is author-or-admin.
    await expect(
      page.getByRole("heading", { name: "Indexing failed" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /indexing again|Re-index/ }),
    ).toBeHidden();
  });

  test("409 is reported as 'already indexing', not as a failure", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail({ embeddingStatus: "READY" }));
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}/reembed`,
      method: "POST",
      status: 409,
      message: "This document is currently being embedded",
    });
    await page.goto(documentUrl);

    await page.getByRole("button", { name: "Re-index" }).click();

    await expect(page.getByText("Already indexing")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${DOCUMENT_ID}$`));
  });

  test("403 explains the rule and does not eject the member from the org", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail({ embeddingStatus: "READY" }));
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}/reembed`,
      method: "POST",
      status: 403,
      message: "Forbidden",
    });
    await page.goto(documentUrl);

    await page.getByRole("button", { name: "Re-index" }).click();

    await expect(page.getByText("You can't re-index this document")).toBeVisible();
    // The claim: a 403 here is about *this document*, not about membership, so
    // the global 403 → /orgs redirect must not fire.
    await expect(page).toHaveURL(new RegExp(`${DOCUMENT_ID}$`));
  });
});
