import { expect, test, type Page } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import { ORG_ID, ORG_NAME } from "./support/orgs";
import {
  DOCUMENT_ID,
  documentDetail,
  documentsUrl,
  documentSummary,
  documentUrl,
  editUrl,
  mockDocumentDetail,
  mockDocumentFailure,
  mockDocumentList,
  mockOrgCounts,
  newDocumentUrl,
  OTHER_PERSON,
  page as pageOf,
} from "./support/documents";

/**
 * The document screens.
 *
 * UI-level, against mocked responses: the backend repo already proves the API
 * contract, and several of the cases that matter most here — a 409 mid-edit, a
 * 402 quota, a 403 on someone else's document — are awkward to provoke for real
 * and trivial to mock.
 *
 * The two behaviours worth stating as *claims* rather than test names:
 *
 *   - a 403 from a document write must **not** redirect to /orgs. It means "you
 *     didn't write this", not "you're not a member", and the redirect would eject
 *     a legitimate member from their own organization.
 *   - a 409 must never resolve itself. Both ways out are things the user picks.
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

test.describe("document list", () => {
  test("lists documents and says who touched each one last", async ({ page }) => {
    await signedIn(page);
    await mockDocumentList(
      page,
      pageOf([
        documentSummary(),
        documentSummary({
          id: "doc-2",
          title: "Release process",
          updatedBy: OTHER_PERSON,
          updatedAt: "2026-08-10T09:00:00.000Z",
        }),
      ]),
    );
    await page.goto(documentsUrl);

    await expect(
      page.getByRole("heading", { name: "Onboarding checklist" }),
    ).toBeVisible();
    // An unedited document names its author; an edited one names the editor.
    // "Written by", not "Created by", to match the wording on the document's own
    // page — the two screens described the same fact with two different verbs.
    await expect(page.getByText("Written by Alice")).toBeVisible();
    await expect(page.getByText("Edited by Bob")).toBeVisible();
  });

  test("offers to write the first one when the organization is empty", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([]));
    await page.goto(documentsUrl);

    await expect(page.getByText("No documents yet")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Write the first one" }),
    ).toBeVisible();
  });

  test("distinguishes an empty search from an empty organization", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([]));
    await page.goto(documentsUrl);

    await page.getByLabel("Search documents by title").fill("nothing matches");

    // The empty-search state must not offer "write the first one" — the search
    // term is not a title, and the useful move is clearing the filter.
    await expect(page.getByText(/No document title matches/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Write the first one" }),
    ).toBeHidden();
  });

  test("sends the search term to the server rather than filtering locally", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await page.goto(documentsUrl);

    const request = page.waitForRequest((req) =>
      req.url().includes("/documents?") && req.url().includes("q=release"),
    );
    await page.getByLabel("Search documents by title").fill("release");
    await request;
  });

  test("asks for the updated ordering when the sort changes", async ({ page }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await page.goto(documentsUrl);

    const request = page.waitForRequest((req) =>
      req.url().includes("sort=updated"),
    );
    await page.getByLabel("Sort documents").selectOption("updated");
    await request;
  });

  test("follows nextCursor rather than guessing from a full page", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()], "cursor-2"));
    await page.goto(documentsUrl);

    // A one-row page with a cursor still has more — which is exactly the case a
    // client inferring "more" from `data.length === limit` gets wrong.
    const next = page.waitForRequest((req) =>
      req.url().includes("cursor=cursor-2"),
    );
    await page.getByRole("button", { name: "Load more" }).click();
    await next;
  });

  test("warns before the quota rather than after a failed save", async ({
    page,
  }) => {
    await signedIn(page);
    await mockOrgCounts(page, { documentCount: 995, documentLimit: 1000 });
    await mockDocumentList(page, pageOf([documentSummary()]));
    await page.goto(documentsUrl);

    await expect(page.getByText("Approaching the document limit")).toBeVisible();
  });
});

test.describe("reading a document", () => {
  test("renders the markdown body and the byline", async ({ page }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([documentSummary()]));
    await mockDocumentDetail(page, documentDetail());
    await page.goto(documentUrl);

    await expect(
      page.getByRole("heading", { name: "Onboarding checklist", level: 1 }),
    ).toBeVisible();
    // `# Onboarding` in the body renders as h2, not a second h1 — the document's
    // title is the page's only h1.
    await expect(
      page.getByRole("heading", { name: "Onboarding", level: 2 }),
    ).toBeVisible();
    await expect(page.locator("article").getByText("Written by Alice")).toBeVisible();
  });

  test("says nothing about an editor when there has been no edit", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentDetail(page, documentDetail());
    await page.goto(documentUrl);

    await expect(page.locator("article").getByText("Written by Alice")).toBeVisible();
    await expect(page.getByText(/edited by/)).toBeHidden();
  });

  test("covers deleted and cross-org with one message", async ({ page }) => {
    await signedIn(page);
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      method: "GET",
      status: 404,
      message: "Document not found",
    });
    await page.goto(documentUrl);

    // The backend answers 404 identically for both so ids can't be probed across
    // tenants. Copy that guessed which one it was would undo that.
    await expect(page.getByText("This document isn't here")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(documentUrl));
  });

  test("hides edit and delete from a member who didn't write it", async ({
    page,
  }) => {
    await signedIn(page, { role: "MEMBER" });
    await mockDocumentDetail(
      page,
      documentDetail({ createdBy: OTHER_PERSON }),
    );
    await page.goto(documentUrl);

    await expect(page.getByRole("link", { name: "Edit" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Delete" })).toBeHidden();
  });

  test("shows them to an owner on someone else's document", async ({ page }) => {
    await signedIn(page, { role: "OWNER" });
    await mockDocumentDetail(
      page,
      documentDetail({ createdBy: OTHER_PERSON }),
    );
    await page.goto(documentUrl);

    await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  });
});

test.describe("deleting", () => {
  test("confirms first, names the document, and promises no undo", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentDetail(page, documentDetail());
    await page.goto(documentUrl);

    await page.getByRole("button", { name: "Delete" }).click();

    await expect(
      page.getByRole("alertdialog", { name: "Delete this document?" }),
    ).toBeVisible();
    await expect(page.getByText(/no trash and no way to restore/)).toBeVisible();
  });

  test("returns to the list after deleting", async ({ page }) => {
    await signedIn(page);
    await mockDocumentList(page, pageOf([]));
    await mockDocumentDetail(page, documentDetail());
    await page.route(
      `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      (route) =>
        route.request().method() === "DELETE"
          ? route.fulfill({ status: 204, body: "" })
          : route.fulfill({ json: documentDetail() }),
    );
    await page.goto(documentUrl);

    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete permanently" }).click();

    await expect(page).toHaveURL(new RegExp(`${documentsUrl}$`));
  });

  test("explains a 403 instead of redirecting to the org picker", async ({
    page,
  }) => {
    await signedIn(page);
    await mockDocumentDetail(page, documentDetail());
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      method: "DELETE",
      status: 403,
      message: "Only the author, or an admin or owner, can modify this document",
    });
    await page.goto(documentUrl);

    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete permanently" }).click();

    // The claim: a document 403 is not a membership problem, so it must not fall
    // through to the global 403 → /orgs redirect.
    await expect(
      page.getByText("You can't delete this document"),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/\/orgs$/);
  });
});

test.describe("creating", () => {
  test("creates a document and opens it", async ({ page }) => {
    await signedIn(page);
    // The list pane stays mounted beside the editor, so its request must be
    // answered here too — registered first, so the POST route below wins for POST.
    await mockDocumentList(page, pageOf([]));
    await page.route(`**/api/v1/orgs/${ORG_ID}/documents`, (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 201, json: documentDetail() })
        : route.fulfill({ json: pageOf([]) }),
    );
    await mockDocumentDetail(page, documentDetail());
    await page.goto(newDocumentUrl);

    await page.getByLabel("Title", { exact: true }).fill("Onboarding checklist");
    await page.getByLabel("Content").fill("# Onboarding\n\nFirst, request access.");
    await page.getByRole("button", { name: "Create", exact: true }).click();

    await expect(page).toHaveURL(new RegExp(documentUrl));
  });

  test("refuses to submit without a title", async ({ page }) => {
    await signedIn(page);
    await page.goto(newDocumentUrl);

    await page.getByRole("button", { name: "Create", exact: true }).click();

    await expect(page.getByText("Give this document a title")).toBeVisible();
  });

  test("keeps the draft on screen when the org is full", async ({ page }) => {
    await signedIn(page);
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents`,
      method: "POST",
      status: 402,
      message: "This organization has reached its limit of 1000 documents.",
      details: { limit: 1000 },
    });
    await page.goto(newDocumentUrl);

    await page.getByLabel("Title", { exact: true }).fill("One too many");
    await page.getByLabel("Content").fill("Body text");
    await page.getByRole("button", { name: "Create", exact: true }).click();

    await expect(page.getByText("This organization is full")).toBeVisible();
    // 402 must not be mistaken for a membership problem either.
    await expect(page).not.toHaveURL(/\/orgs$/);
    await expect(page.getByLabel("Content")).toHaveValue("Body text");
  });

  test("previews with the same renderer the read screen uses", async ({
    page,
  }) => {
    await signedIn(page);
    await page.goto(newDocumentUrl);

    await page.getByLabel("Content").fill("# Preview me");
    await page.getByRole("button", { name: "Preview" }).click();

    await expect(
      page.getByRole("heading", { name: "Preview me" }),
    ).toBeVisible();
  });
});

test.describe("editing and conflicts", () => {
  async function openEditor(page: Page) {
    await signedIn(page);
    await mockDocumentDetail(page, documentDetail({ version: 3 }));
    await page.goto(editUrl);
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Onboarding checklist");
  }

  test("sends the version it read", async ({ page }) => {
    await openEditor(page);

    const save = page.waitForRequest(
      (req) =>
        req.method() === "PATCH" && req.url().includes(`/documents/${DOCUMENT_ID}`),
    );
    await page.getByLabel("Title", { exact: true }).fill("Renamed");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    const body = (await save).postDataJSON() as { version: number };
    // The whole lost-update contract: the version sent is the one that was read,
    // not one fetched at save time.
    expect(body.version).toBe(3);
  });

  test("turns a 409 into a choice, keeping the user's text", async ({ page }) => {
    await openEditor(page);
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      method: "PATCH",
      status: 409,
      message: "This document has been modified since you loaded it",
      details: { currentVersion: 7, updatedAt: "2026-08-12T12:00:00.000Z" },
    });

    await page.getByLabel("Content").fill("my unsaved paragraph");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(
      page.getByText(/Someone else saved this document/),
    ).toBeVisible();
    await expect(page.getByText(/version 7/)).toBeVisible();
    // The single most important assertion in this file: the work is still there.
    await expect(page.getByLabel("Content")).toHaveValue("my unsaved paragraph");
  });

  test("does not retry a 409 by itself", async ({ page }) => {
    await openEditor(page);

    let patches = 0;
    await page.route(
      `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        patches += 1;
        return route.fulfill({
          status: 409,
          json: {
            statusCode: 409,
            message: "modified since",
            error: "Conflict",
            details: { currentVersion: 7 },
          },
        });
      },
    );

    await page.getByLabel("Content").fill("mine");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Someone else saved/)).toBeVisible();
    await page.waitForTimeout(500);

    // An automatic retry against the fresh version is one line of code and is
    // precisely the lost update the compare-and-swap exists to prevent.
    expect(patches).toBe(1);
  });

  test("re-reads the current version before overwriting, on request", async ({
    page,
  }) => {
    await openEditor(page);

    const versions: number[] = [];
    await page.route(
      `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      (route) => {
        const request = route.request();
        if (request.method() === "GET") {
          return route.fulfill({ json: documentDetail({ version: 7 }) });
        }
        if (request.method() === "PATCH") {
          const body = request.postDataJSON() as { version: number };
          versions.push(body.version);
          return versions.length === 1
            ? route.fulfill({
                status: 409,
                json: {
                  statusCode: 409,
                  message: "modified since",
                  error: "Conflict",
                  details: { currentVersion: 7 },
                },
              })
            : route.fulfill({ json: documentDetail({ version: 8 }) });
        }
        return route.fallback();
      },
    );

    await page.getByLabel("Content").fill("mine wins");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Someone else saved/)).toBeVisible();

    await page.getByRole("button", { name: "Save mine, replacing theirs" }).click();

    await expect(page).toHaveURL(new RegExp(documentUrl));
    // First attempt used the version read at load; the overwrite used the one
    // re-read at that moment. The second read is what makes it a deliberate
    // overwrite rather than an automatic retry.
    expect(versions).toEqual([3, 7]);
  });

  test("warns before leaving with unsaved changes", async ({ page }) => {
    await openEditor(page);

    await page.getByLabel("Content").fill("something new");
    await page.getByRole("button", { name: "Cancel" }).click();

    await expect(
      page.getByRole("alertdialog", { name: "Leave without saving?" }),
    ).toBeVisible();
  });

  test("leaves immediately when nothing changed", async ({ page }) => {
    await openEditor(page);

    await page.getByRole("button", { name: "Cancel" }).click();

    await expect(page).toHaveURL(new RegExp(documentUrl));
  });

  test("explains a 403 on save rather than redirecting", async ({ page }) => {
    await openEditor(page);
    await mockDocumentFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/documents/${DOCUMENT_ID}`,
      method: "PATCH",
      status: 403,
      message: "Only the author, or an admin or owner, can modify this document",
    });

    await page.getByLabel("Title", { exact: true }).fill("Renamed");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByText("You can't edit this document")).toBeVisible();
    await expect(page).not.toHaveURL(/\/orgs$/);
  });
});

test.describe("navigation", () => {
  test("keeps the Documents tab active inside a document", async ({ page }) => {
    await signedIn(page);
    await mockDocumentDetail(page, documentDetail());
    await page.goto(documentUrl);

    // `exact` matters: an accessible-name lookup is a substring match, so
    // "Documents" also hits the "All documents" back link on this very page.
    // An exact-match *tab* would lose its highlight the moment a document opened.
    await expect(
      page.getByRole("link", { name: "Documents", exact: true }),
    ).toHaveAttribute("aria-current", "page");
  });
});
