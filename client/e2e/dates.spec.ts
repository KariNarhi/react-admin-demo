import { expect, test } from "./fixtures";

test.use({ timezoneId: "Europe/Helsinki", locale: "en-US" });

test("every seeded post shows the same calendar date, 10/8/2020", async ({ page }) => {
  await page.goto("/#/posts");
  for (const title of ["Post One", "Post Two", "Post Three", "Post Four"]) {
    await expect(page.getByRole("row", { name: new RegExp(title) })).toContainText("10/8/2020");
  }
});
