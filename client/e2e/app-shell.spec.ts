import { expect, test } from "./fixtures";

test.describe("language", () => {
  test("switches to Finnish, persists across a reload and sets html[lang]", async ({ page }) => {
    await page.goto("/#/posts");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("menuitem", { name: "Suomi" }).click();
    await expect(page.getByRole("button", { name: "Otsikko" }).first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "fi");

    await page.reload();
    await expect(page.getByRole("button", { name: "Suomi" })).toBeVisible();
    await expect(page.getByRole("button", { name: /otsikko/i }).first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  });
});

test.describe("theme", () => {
  const bodyBackground = (page: import("@playwright/test").Page) =>
    page.evaluate(() => getComputedStyle(document.body).backgroundImage);

  test("toggles between dark and light and remembers the choice", async ({ page }) => {
    await page.goto("/#/posts");
    await expect(page.getByRole("row", { name: /Post One/ })).toBeVisible();
    // Dark gradient starts with deep violet #3b146b.
    expect(await bodyBackground(page)).toContain("rgb(59, 20, 107)");

    await page.getByRole("button", { name: "Toggle light/dark mode" }).click();
    await expect.poll(() => bodyBackground(page)).toContain("rgb(246, 236, 255)");

    await page.reload();
    await expect(page.getByRole("row", { name: /Post One/ })).toBeVisible();
    expect(await bodyBackground(page)).toContain("rgb(246, 236, 255)");
  });
});

test.describe("system preference", () => {
  test.use({ colorScheme: "light" });

  test("the default theme is dark even when the system prefers light", async ({ page }) => {
    await page.goto("/#/posts");
    await expect(page.getByRole("row", { name: /Post One/ })).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain(
      "rgb(59, 20, 107)",
    );
  });
});

test.describe("states", () => {
  test("shows the error state when the API fails", async ({ page }) => {
    await page.route((url) => url.pathname === "/api/posts", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "Database down" }),
      }),
    );
    await page.goto("/#/posts");

    await expect(page.getByText("Database down")).toBeVisible();
  });

  test("shows the empty state", async ({ page, api }) => {
    api.seed({ posts: [], users: [] });
    await page.goto("/#/posts");

    await expect(page.getByText(/No .* yet\./)).toBeVisible();
    await expect(page.getByRole("link", { name: "Create" }).first()).toBeVisible();
  });
});
