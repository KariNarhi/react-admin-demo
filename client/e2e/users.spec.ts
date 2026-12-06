import { expect, test } from "./fixtures";

test.describe("users", () => {
  test("lists users with a mailto link", async ({ page }) => {
    await page.goto("/#/users");

    await expect(page.getByRole("row", { name: /John Doe/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "john@doe.com" })).toHaveAttribute(
      "href",
      "mailto:john@doe.com",
    );
    await expect(page.getByText("1-1 of 1")).toBeVisible();
  });

  test("creates a user", async ({ page, api }) => {
    await page.goto("/#/users/create");
    await page.getByRole("textbox", { name: "Name" }).fill("Jane Roe");
    await page.getByRole("textbox", { name: "Email" }).fill("jane@roe.com");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Element created")).toBeVisible();
    await expect(page).toHaveURL(/#\/users\/new-1$/);
    expect(api.store.rows("users").at(-1)).toMatchObject({ name: "Jane Roe", email: "jane@roe.com" });
  });

  test("blocks saving a user with an invalid email and sends no write", async ({ page, api }) => {
    await page.goto("/#/users/create");
    await page.getByRole("textbox", { name: "Name" }).fill("Jane Roe");
    await page.getByRole("textbox", { name: "Email" }).fill("not-an-email");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Must be a valid email")).toBeVisible();
    await expect(page).toHaveURL(/#\/users\/create$/);
    await page.waitForTimeout(1000);
    expect(api.requests.filter((r) => r.method === "POST" || r.method === "PUT")).toEqual([]);
  });

  test("edits a user", async ({ page, api }) => {
    await page.goto("/#/users");
    await page.getByRole("row", { name: /John Doe/ }).getByRole("link", { name: "Edit" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Johnny");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("row", { name: /Johnny/ })).toBeVisible();
    await expect
      .poll(() => api.store.rows("users")[0]?.name, { timeout: 10_000 })
      .toBe("Johnny");
  });

  test("deletes a user after the undo window", async ({ page, api }) => {
    await page.goto("/#/users");
    await page.getByRole("row", { name: /John Doe/ }).getByRole("button", { name: "Delete" }).click();

    await expect(page.getByText(/No .* yet\./)).toBeVisible();
    await expect.poll(() => api.store.rows("users"), { timeout: 10_000 }).toEqual([]);
  });
});
