import { expect, test } from "./fixtures";

// A phone-sized viewport only (no isMobile/touch emulation, which Firefox lacks).
test.use({ viewport: { width: 390, height: 844 } });

test("lists render as cards and the brand replaces the page title", async ({ page }) => {
  await page.goto("/#/posts");

  await expect(page.getByText("Post One")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByRole("banner").getByText("Vice City Admin")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("heading")).toBeHidden();
});

test("tapping a card opens the edit page", async ({ page }) => {
  await page.goto("/#/posts");
  await page.getByText("Post One").click();

  await expect(page).toHaveURL(/#\/posts\/1$/);
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Post One");
});

test("the hamburger opens the menu drawer", async ({ page }) => {
  await page.goto("/#/posts");
  await expect(page.getByText("Post One")).toBeVisible();

  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("menuitem", { name: "Users" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Users" }).click();
  await expect(page).toHaveURL(/#\/users/);
});
