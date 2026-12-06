import { expect, test } from "./fixtures";

test.describe("posts", () => {
  test("lists the seeded posts", async ({ page }) => {
    await page.goto("/#/posts");

    await expect(page.getByRole("row", { name: /Post One/ })).toBeVisible();
    await expect(page.getByRole("row", { name: /Post Four/ })).toBeVisible();
    await expect(page.getByText("1-4 of 4")).toBeVisible();
  });

  test("creates a post", async ({ page, api }) => {
    await page.goto("/#/posts");
    await page.getByRole("link", { name: "Create" }).first().click();

    await page.getByRole("textbox", { name: "Title" }).fill("Brand new");
    await page.getByRole("textbox", { name: "Body" }).fill("Written in a test");
    await page.getByLabel("Published").fill("2024-01-15");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Element created")).toBeVisible();
    await expect(page).toHaveURL(/#\/posts\/new-1$/);
    expect(api.store.rows("posts").at(-1)).toMatchObject({
      id: "new-1",
      title: "Brand new",
      body: "Written in a test",
      publishedAt: "2024-01-15",
    });
  });

  test("blocks saving a post without a title and sends no write", async ({ page, api }) => {
    await page.goto("/#/posts/create");
    // Save is disabled on a pristine form, so make it dirty without a title.
    await page.getByRole("textbox", { name: "Body" }).fill("Only a body");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Required")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Title" })).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/#\/posts\/create$/);
    // Give a wrongly sent POST time to show up.
    await page.waitForTimeout(1000);
    expect(api.requests.filter((r) => r.method === "POST" || r.method === "PUT")).toEqual([]);
  });

  test("edits a post; the PUT is sent after the undo window", async ({ page, api }) => {
    await page.goto("/#/posts");
    await page.getByRole("row", { name: /Post Two/ }).getByRole("link", { name: "Edit" }).click();

    const title = page.getByRole("textbox", { name: "Title" });
    await expect(title).toHaveValue("Post Two");
    await title.fill("Post Two edited");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("row", { name: /Post Two edited/ })).toBeVisible();
    await expect
      .poll(() => api.store.rows("posts").find((p) => p.id === "2")?.title, { timeout: 10_000 })
      .toBe("Post Two edited");
  });

  test("restores a deleted post on UNDO and never sends the DELETE", async ({ page, api }) => {
    await page.goto("/#/posts");
    const row = page.getByRole("row", { name: /Post Three/ });
    await row.getByRole("button", { name: "Delete" }).click();

    await expect(page.getByText("Element deleted")).toBeVisible();
    await expect(row).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();

    await expect(page.getByRole("row", { name: /Post Three/ })).toBeVisible();
    // Give a wrongly sent DELETE time to show up.
    await page.waitForTimeout(5000);
    expect(api.requests.filter((r) => r.method === "DELETE")).toEqual([]);
    expect(api.store.rows("posts")).toHaveLength(4);
  });

  test("commits a delete after the undo window", async ({ page, api }) => {
    await page.goto("/#/posts");
    await page
      .getByRole("row", { name: /Post Three/ })
      .getByRole("button", { name: "Delete" })
      .click();

    await expect
      .poll(() => api.store.rows("posts").map((p) => p.id), { timeout: 10_000 })
      .not.toContain("3");
    expect(api.requests.filter((r) => r.method === "DELETE").map((r) => r.pathname)).toEqual([
      "/api/posts/3",
    ]);
  });
});
