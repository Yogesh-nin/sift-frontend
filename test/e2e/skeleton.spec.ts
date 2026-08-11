import { expect, test } from "@playwright/test";

/**
 * Proves the app boots and renders. It deliberately does NOT assert the backend
 * is reachable — that would make the suite fail whenever the backend happens to
 * be stopped, which is a fact about your machine, not a regression.
 *
 * Real flow specs (signup → org → invite → accept) get written per screen, as
 * each one is actually built.
 */
test("renders the skeleton page and reports backend status", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Sift", level: 1 })).toBeVisible();

  // Either outcome is a pass — what matters is that the check ran and rendered.
  await expect(
    page.getByRole("heading", { name: /^Backend (reachable|unreachable)$/ }),
  ).toBeVisible();
});
