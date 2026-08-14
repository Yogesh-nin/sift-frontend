import { expect, test, type Page } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import { ORG_ID, ORG_NAME } from "./support/orgs";
import {
  documentDetail,
  documentUrl,
  mockDocumentDetail,
  mockOrgCounts,
  newDocumentUrl,
} from "./support/documents";

/**
 * Proof that a document body cannot execute.
 *
 * **Why this file exists separately.** The backend stores document content
 * verbatim and does not sanitize it — deliberately, and documented on its side.
 * So the content rendered here is unsanitized markdown written by one member of
 * an organization and displayed to every other member. Because this app keeps a
 * 30-day refresh token in `localStorage`, a stored XSS in a document is not a
 * defacement: it is every colleague who opens that document handing over their
 * account.
 *
 * `components/documents/markdown.tsx` prevents this by construction —
 * react-markdown builds a React element tree and never an HTML string — and
 * `eslint.config.mjs` bans the two things that would undo it (`rehype-raw` and
 * `dangerouslySetInnerHTML`). Those are both *internal* guarantees. This file is
 * the external one: it stores real payloads and asserts, from the outside, that
 * nothing runs.
 *
 * If any test here fails, do not fix the test.
 */

/** Anything a payload manages to fire lands here. */
async function watchForExecution(page: Page): Promise<string[]> {
  const fired: string[] = [];

  page.on("dialog", (dialog) => {
    fired.push(`dialog:${dialog.message()}`);
    void dialog.dismiss();
  });
  await page.exposeFunction("__xssFired", (label: string) => {
    fired.push(label);
  });
  page.on("pageerror", (error) => {
    // A payload that throws still proves it was *evaluated*.
    if (String(error.message).includes("XSS")) fired.push("pageerror");
  });

  return fired;
}

async function signedIn(page: Page) {
  await page.goto("/login");
  await seedSession(page);
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        ...CURRENT_USER,
        memberships: [{ role: "OWNER", org: { id: ORG_ID, name: ORG_NAME } }],
      },
    }),
  );
  await mockOrgsLanding(page);
  await mockOrgCounts(page);
}

/**
 * The payload set.
 *
 * Each is a real technique rather than a variation on `<script>`: the interesting
 * failures are the ones that survive a naive tag blocklist.
 */
const PAYLOADS: ReadonlyArray<{ name: string; markdown: string }> = [
  {
    name: "a bare script tag",
    markdown: `<script>window.__xssFired("script")</script>`,
  },
  {
    name: "an image error handler",
    markdown: `<img src="x" onerror="window.__xssFired('img-onerror')">`,
  },
  {
    name: "an svg onload",
    markdown: `<svg onload="window.__xssFired('svg-onload')"></svg>`,
  },
  {
    name: "an iframe with a javascript src",
    markdown: `<iframe src="javascript:window.__xssFired('iframe')"></iframe>`,
  },
  {
    name: "a body onload attribute",
    markdown: `<body onload="window.__xssFired('body-onload')">`,
  },
  {
    name: "a details/ontoggle handler",
    markdown: `<details open ontoggle="window.__xssFired('ontoggle')"></details>`,
  },
  {
    name: "raw HTML inside a markdown blockquote",
    // Nesting matters: a renderer that escapes at the top level but not inside
    // block constructs is a real bug class.
    markdown: `> <img src=x onerror="window.__xssFired('nested')">`,
  },
  {
    name: "an HTML comment hiding a script",
    markdown: `<!--><script>window.__xssFired("comment")</script>-->`,
  },
];

for (const payload of PAYLOADS) {
  test(`does not execute ${payload.name}`, async ({ page }) => {
    const fired = await watchForExecution(page);
    await signedIn(page);
    await mockDocumentDetail(page, documentDetail({ content: payload.markdown }));

    await page.goto(documentUrl);
    await expect(
      page.getByRole("heading", { name: "Onboarding checklist", level: 1 }),
    ).toBeVisible();
    // Give anything asynchronous (an image 404 → onerror) a chance to fire.
    await page.waitForTimeout(300);

    expect(fired).toEqual([]);

    // The elements must not exist *inside the rendered body* — proving the markup
    // was never parsed into DOM, not merely that it failed to run. Scoped to
    // `[data-markdown-body]` because a page-wide `script` selector counts
    // Next.js's own two dozen bundle tags and would prove nothing.
    const body = page.locator("[data-markdown-body]");
    await expect(body).toBeVisible();
    expect(await body.locator("script").count()).toBe(0);
    expect(await body.locator("iframe").count()).toBe(0);
    expect(await body.locator("svg").count()).toBe(0);
    expect(
      await body.locator("[onerror], [onload], [ontoggle]").count(),
    ).toBe(0);
  });
}

test("renders dangerous markup as visible text instead of dropping it", async ({
  page,
}) => {
  await signedIn(page);
  await mockDocumentDetail(
    page,
    documentDetail({ content: `<img src=x onerror="alert(1)">` }),
  );
  await page.goto(documentUrl);

  // Silently swallowing it would be its own bug: a document that legitimately
  // discusses HTML must still be readable. Inert *and* visible is the goal.
  await expect(page.getByText(/onerror/)).toBeVisible();
});

test("strips a javascript: link rather than rendering it clickable", async ({
  page,
}) => {
  const fired = await watchForExecution(page);
  await signedIn(page);
  await mockDocumentDetail(
    page,
    documentDetail({
      content: `[click me](javascript:window.__xssFired('link'))`,
    }),
  );
  await page.goto(documentUrl);

  const link = page.getByRole("link", { name: "click me" });
  if (await link.count()) {
    const href = await link.first().getAttribute("href");
    expect(href ?? "").not.toContain("javascript:");
    await link.first().click({ force: true });
  }

  await page.waitForTimeout(200);
  expect(fired).toEqual([]);
});

test("does not execute a payload in the editor's live preview", async ({
  page,
}) => {
  const fired = await watchForExecution(page);
  await signedIn(page);
  await page.goto(newDocumentUrl);

  // The preview is the same component, but it renders text the user is typing
  // *right now* — worth asserting separately, since a second render path is
  // exactly where a sanitizer-based approach tends to grow a hole.
  await page.getByLabel("Content").fill(`<img src=x onerror="window.__xssFired('preview')">`);
  await page.getByRole("button", { name: "Preview" }).click();
  await page.waitForTimeout(300);

  expect(fired).toEqual([]);
  expect(
    await page.locator("[data-markdown-body] [onerror]").count(),
  ).toBe(0);
});

test("sets the security headers that contain a mistake here", async ({
  page,
}) => {
  // Defence in depth behind the renderer, not instead of it — but a header that
  // silently stopped being sent is worth catching.
  const response = await page.goto("/login");
  const headers = response?.headers() ?? {};

  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("object-src 'none'");
  expect(headers["content-security-policy"]).toContain("base-uri 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});
