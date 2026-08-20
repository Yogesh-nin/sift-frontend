import { expect, test } from "@playwright/test";
import { ORG_NAME, mockOrgsLanding, seedSession } from "./support/auth";

/**
 * `/` - the fork.
 *
 * This file replaces `skeleton.spec.ts`, whose job was proving the app booted
 * and could reach the backend. Both claims are now made better elsewhere: every
 * other spec in the suite fails if the app stops booting, and whether the
 * backend is up is a fact about the machine rather than a regression.
 *
 * What is worth asserting is that neither answer at `/` is a dead end, and that
 * the signed-in one never shows a sign-in form on the way.
 */
test("sends a signed-out visitor to sign in", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("sends a signed-in visitor to their organizations", async ({ page }) => {
  await page.goto("/login");
  await seedSession(page);
  await mockOrgsLanding(page);

  await page.goto("/");

  await expect(page).toHaveURL(/\/orgs$/);
  await expect(
    page.getByRole("link", { name: new RegExp(ORG_NAME) }),
  ).toBeVisible();
});

test("leaves nothing to go back to", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);

  // `replace`, not `push`: Back from /login must leave the app rather than
  // return to `/` and be bounced forward again.
  await expect(
    page.evaluate(() => window.history.length),
  ).resolves.toBeLessThanOrEqual(2);
});
