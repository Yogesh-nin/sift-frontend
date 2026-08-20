import { expect, test, type Page } from "@playwright/test";
import { CURRENT_USER, mockOrgsLanding, seedSession } from "./support/auth";
import { ORG_ID, ORG_NAME } from "./support/orgs";
import {
  SESSION_ID,
  TURN_LIMIT,
  chatSession,
  chatSessionDetail,
  chatMessage,
  chatUrl,
  doneEvent,
  mockAsk,
  mockChatFailure,
  mockChatSession,
  mockChatSessions,
  recordAsks,
  sessionUrl,
} from "./support/chat";

/**
 * The chat screens.
 *
 * UI-level against mocked responses, like the rest of this suite. The backend
 * repo proves the pipeline - retrieval, grounding, refusal, tenant isolation -
 * and none of that is provable from here. What *is* provable from here is what
 * the interface claims on the backend's behalf, and four of these are claims
 * rather than test names:
 *
 *   - **a failure mid-answer must be reported as a failure.** The stream carries
 *     its own errors because the status line was spent on `200` before the first
 *     token. A client that ignored the `error` event would show half an answer
 *     and simply stop, which is indistinguishable from the model finishing.
 *   - **and it must say nothing was saved.** The backend commits a turn in one
 *     transaction after the stream ends, so a failed turn leaves the conversation
 *     untouched. Without that sentence, asking again looks risky.
 *   - **a 404 must not bounce to /orgs.** Sessions are private to their creator,
 *     so a colleague's session id answers 404 - that is a fact about one
 *     conversation, not about membership, and the global redirect would eject a
 *     member from an org they belong to.
 *   - **the similarity score must not reach the screen**, for the reason the
 *     search spec says: the numbers interleave across queries, and a correctly
 *     refused question has scored higher than a correctly answered one.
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
}

test.describe("chat", () => {
  test("answers a question and lists the documents it drew on", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(page, chatSessionDetail({ turnCount: 0 }));
    await mockAsk(page, [
      { event: "delta", data: { text: "Staff expecting a child " } },
      { event: "delta", data: { text: "may take up to 26 weeks at full pay. [1]" } },
      doneEvent(),
    ]);

    await page.goto(sessionUrl);
    await page.getByLabel("Your question").fill("What about parental leave?");
    await page.getByRole("button", { name: "Send question" }).click();

    // The question appears before any answer does - it is rendered from local
    // state, since the backend persists nothing until the turn completes.
    await expect(
      page.getByText("What about parental leave?"),
    ).toBeVisible();
    await expect(
      page.getByText("may take up to 26 weeks at full pay"),
    ).toBeVisible();

    // The sources, and the link back to the document each came from.
    await expect(page.getByRole("link", { name: /Employee Handbook/ })).toBeVisible();
    // `.first()` deliberately: the marker appears twice, in the answer's text and
    // in the source list, which is the whole point of it being a marker.
    await expect(page.getByText("[1]").first()).toBeVisible();
  });

  test("never renders the similarity score", async ({ page }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(page, chatSessionDetail({ turnCount: 0 }));
    await mockAsk(page, [doneEvent()]);

    await page.goto(sessionUrl);
    await page.getByLabel("Your question").fill("Parental leave?");
    await page.getByRole("button", { name: "Send question" }).click();
    await expect(page.getByRole("link", { name: /Employee Handbook/ })).toBeVisible();

    // The fixture's score is 0.7311. Neither the raw value nor the percentage a
    // UI would be tempted to derive from it may appear anywhere.
    const body = await page.locator("body").innerText();
    expect(body).not.toContain("0.73");
    expect(body).not.toContain("73%");
  });

  test("typing a question sends nothing until it is submitted", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(page, chatSessionDetail({ turnCount: 0 }));
    const asks = await recordAsks(page);

    await page.goto(sessionUrl);
    await page
      .getByLabel("Your question")
      .pressSequentially("how much leave", { delay: 20 });
    // Long enough that a debounce would have fired by now.
    await page.waitForTimeout(600);

    expect(asks).toHaveLength(0);
  });

  test("reports a failure that arrives mid-answer, and says nothing was saved", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(page, chatSessionDetail({ turnCount: 0 }));
    // A 200 whose stream turns into a 503 - the case a status code cannot
    // express, because the headers were flushed before the model failed.
    await mockAsk(page, [
      { event: "delta", data: { text: "Staff expecting a child" } },
      {
        event: "error",
        data: {
          statusCode: 503,
          message: "The assistant is unavailable",
          error: "Service Unavailable",
        },
      },
    ]);

    await page.goto(sessionUrl);
    await page.getByLabel("Your question").fill("Parental leave?");
    await page.getByRole("button", { name: "Send question" }).click();

    // Filtered rather than a bare `getByRole("alert")`: Next.js renders its own
    // empty route announcer with that role on every page, so the unfiltered
    // locator is always two elements.
    await expect(
      page.getByRole("alert").filter({ hasText: "The assistant is unavailable" }),
    ).toBeVisible();
    await expect(page.getByText("nothing was asked")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ask again" })).toBeVisible();
  });

  test("a conversation at its turn limit refuses before anything is typed", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(
      page,
      chatSessionDetail({ turnCount: TURN_LIMIT, messages: [chatMessage()] }),
    );

    await page.goto(sessionUrl);

    await expect(page.getByText("This conversation is full")).toBeVisible();
    // The point of exposing `turnLimit`: the box is gone before someone writes a
    // question that would come back as a 409.
    await expect(page.getByLabel("Your question")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Start a new one" }),
    ).toBeVisible();
  });

  test("a session that isn't yours is a 404, and does not bounce to /orgs", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatFailure(page, {
      url: `**/api/v1/orgs/${ORG_ID}/chat/sessions/${SESSION_ID}`,
      status: 404,
      message: "Chat session not found",
    });

    await page.goto(sessionUrl);

    await expect(
      page.getByRole("alert").filter({ hasText: "This conversation isn't here" }),
    ).toBeVisible();
    // Still on the conversation's URL. A 403 → /orgs redirect firing here would
    // be the bug: membership is fine, the session simply isn't the caller's.
    await expect(page).toHaveURL(new RegExp(`/chat/${SESSION_ID}$`));
  });

  test("the first question creates the session and lands on its URL", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page, {
      sessions: [],
      created: chatSession({ title: null, turnCount: 0 }),
    });
    await mockChatSession(page, chatSessionDetail({ title: null, turnCount: 0 }));
    // The deltas concatenate to exactly the `done` payload's `content`, as the
    // real endpoint's do - a fixture where they differ would be testing a
    // stream the backend cannot produce, and the screen would appear to swap
    // the answer out at the end.
    await mockAsk(page, [
      { event: "delta", data: { text: "Staff expecting a child " } },
      { event: "delta", data: { text: "may take up to 26 weeks at full pay. [1]" } },
      doneEvent({ title: "Parental leave" }),
    ]);

    await page.goto(chatUrl);
    await page.getByLabel("Your question").fill("What about parental leave?");
    await page.getByRole("button", { name: "Send question" }).click();

    // The navigation happens under an open stream: the session is created, the
    // route changes, and the answer that was already generating is what lands.
    await expect(page).toHaveURL(new RegExp(`/chat/${SESSION_ID}$`));
    await expect(
      page.getByText("may take up to 26 weeks at full pay"),
    ).toBeVisible();
    // The title the backend derived from the first question, in the sidebar -
    // proof the `done` payload was applied rather than the transcript refetched.
    await expect(
      page.getByRole("heading", { name: "Parental leave" }),
    ).toBeVisible();
  });

  test("renames a conversation from its own screen", async ({ page }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(page, chatSessionDetail({ messages: [chatMessage()] }), {
      renamed: chatSessionDetail({
        title: "Leave policy",
        messages: [chatMessage()],
      }),
    });

    await page.goto(sessionUrl);
    await page.getByRole("button", { name: "Conversation actions" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();

    const field = page.getByLabel("Conversation title");
    await field.fill("Leave policy");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByRole("heading", { name: "Leave policy" }),
    ).toBeVisible();
  });

  test("deleting a conversation is confirmed, then returns to the empty box", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page);
    await mockChatSession(page, chatSessionDetail({ messages: [chatMessage()] }));

    await page.goto(sessionUrl);
    await page.getByRole("button", { name: "Conversation actions" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();

    // The transcript is unrecoverable, so it is confirmed - and the confirmation
    // says the documents are untouched, which is the thing someone is afraid of.
    await expect(
      page.getByRole("alertdialog").getByText("Your documents are untouched", {
        exact: false,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();

    await expect(page).toHaveURL(new RegExp("/chat$"));
    await expect(
      page.getByRole("heading", { name: "Ask about your documents" }),
    ).toBeVisible();
  });

  test("the empty box explains that answers come only from these documents", async ({
    page,
  }) => {
    await signedIn(page);
    await mockChatSessions(page, { sessions: [] });

    await page.goto(chatUrl);

    // The single most important expectation this screen has to set. Everything
    // about it looks like a general-purpose assistant and it is not one.
    await expect(
      page.getByText("not a general-purpose assistant", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByText("No conversations yet", { exact: false }),
    ).toBeVisible();
  });

  test("chat is reachable from the rail", async ({ page }) => {
    await signedIn(page);
    await mockChatSessions(page, { sessions: [] });
    await page.route(`**/api/v1/orgs/${ORG_ID}`, (route) =>
      route.fulfill({
        json: {
          id: ORG_ID,
          name: ORG_NAME,
          plan: "free",
          createdAt: CURRENT_USER.createdAt,
          updatedAt: CURRENT_USER.createdAt,
          memberCount: 1,
          documentCount: 3,
          documentLimit: 1000,
        },
      }),
    );
    await page.route(`**/api/v1/orgs/${ORG_ID}/members`, (route) =>
      route.fulfill({ json: [] }),
    );

    await page.goto(`/orgs/${ORG_ID}`);
    await page
      .getByRole("navigation", { name: "Organization sections" })
      .getByRole("link", { name: "Chat" })
      .click();

    await expect(page).toHaveURL(new RegExp("/chat$"));
  });
});
