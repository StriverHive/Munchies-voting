const { test, expect } = require("@playwright/test");

test.describe("Public vote page (E2E smoke)", () => {
  test("vote route renders portal shell", async ({ page }) => {
    await page.goto("/vote/000000000000000000000000");
    // A fake ballot id (or no backend in CI) renders the unavailable state
    await expect(
      page.getByRole("heading", { name: /ballot unavailable/i })
    ).toBeVisible({ timeout: 60000 });
    await expect(page.getByText(/private employee ballot/i)).toBeVisible();
  });
});
 