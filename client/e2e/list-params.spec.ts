import { makePosts, makeSeed } from "../src/test/fixtures";
import type { Seed } from "../src/test/mockApi/store";
import { expect, test } from "./fixtures";

test.beforeEach(({ api }) => {
  api.seed({ posts: makePosts(25), users: makeSeed().users } as unknown as Seed);
});

const lastList = (api: { requests: { method: string; pathname: string; searchParams: URLSearchParams }[] }) =>
  api.requests.filter((r) => r.method === "GET" && r.pathname === "/api/posts").at(-1);

test("sorts by title and paginates, sending sort and range to the API", async ({ page, api }) => {
  await page.goto("/#/posts");
  await expect(page.getByText("1-10 of 25")).toBeVisible();

  await page.getByRole("button", { name: "Sort by title ascending" }).click();
  await expect.poll(() => lastList(api)?.searchParams.get("sort")).toBe('["title","ASC"]');
  await page.getByRole("button", { name: "Sort by title descending" }).click();
  await expect.poll(() => lastList(api)?.searchParams.get("sort")).toBe('["title","DESC"]');
  await expect(page.getByRole("row", { name: /Post 25/ })).toBeVisible();

  await page.getByRole("button", { name: "Go to next page" }).click();
  await expect(page.getByText("11-20 of 25")).toBeVisible();
  await expect
    .poll(() => api.requests.map((r) => r.searchParams.get("range")))
    .toContain("[10,19]");
  await expect(page).toHaveURL(/title/);
  await expect(page).toHaveURL(/page%22%3A2|page":2|page=2/);
});

test("keeps sort and page after navigating away and back", async ({ page }) => {
  await page.goto("/#/posts");
  await expect(page.getByText("1-10 of 25")).toBeVisible();
  await page.getByRole("button", { name: "Sort by title ascending" }).click();
  await page.getByRole("button", { name: "Sort by title descending" }).click();
  // Wait for each change to land before the next one, or clicks race the refetch.
  await expect(page.getByRole("row").nth(1)).toContainText("Post 25");
  await page.getByRole("button", { name: "Go to next page" }).click();
  await expect(page.getByText("11-20 of 25")).toBeVisible();
  await expect(page.getByRole("row").nth(1)).toContainText("Post 15");

  await page.getByRole("menuitem", { name: "Users" }).click();
  await expect(page.getByRole("row", { name: /John Doe/ })).toBeVisible();
  await page.getByRole("menuitem", { name: "Posts" }).click();

  await expect(page.getByText("11-20 of 25")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sort by title ascending" })).toBeVisible();
  // Descending order, page 2: Post 15 is the first row after the header.
  await expect(page.getByRole("row").nth(1)).toContainText("Post 15");
});
