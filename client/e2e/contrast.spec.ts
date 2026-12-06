import type { Page } from "@playwright/test";
import { failing, measureContrast } from "./contrast";
import { expect, test } from "./fixtures";
import { makePosts, seedUsers } from "../src/test/fixtures";
import type { Seed } from "../src/test/mockApi/store";

// axe reports text over the translucent panels and the page gradient as
// "incomplete" (it cannot resolve backdrop-filter backgrounds), so a clean axe run
// does not prove contrast. These tests measure the painted pixels instead (see
// contrast.ts): every text run must reach 4.5:1 (3:1 for large text and icons).
// Chromium only: the measurement is browser independent, the result is not.

const THEMES = ["dark", "light"] as const;

const settle = (page: Page) => page.waitForTimeout(600);

interface Screen {
  name: string;
  hash: string;
  ready: (page: Page) => Promise<void>;
  // Extra interaction before measuring (error state, notification).
  prepare?: (page: Page) => Promise<void>;
  // A full page of rows reaches the coral end of the gradient, the worst background.
  fullPage?: boolean;
}

const SCREENS: Screen[] = [
  { name: "posts list", hash: "#/posts", ready: (p) => expect(p.getByRole("row", { name: /Post One/ })).toBeVisible() },
  {
    name: "posts list, 10 rows (down to the coral end of the gradient)",
    hash: "#/posts",
    fullPage: true,
    ready: (p) => expect(p.getByRole("row", { name: /Post 10/ })).toBeVisible(),
  },
  { name: "post edit", hash: "#/posts/1", ready: (p) => expect(p.getByRole("textbox", { name: "Title" })).toHaveValue("Post One") },
  { name: "post create", hash: "#/posts/create", ready: (p) => expect(p.getByRole("textbox", { name: "Title" })).toBeVisible() },
  { name: "users list", hash: "#/users", ready: (p) => expect(p.getByRole("row", { name: /John Doe/ })).toBeVisible() },
  { name: "user edit", hash: "#/users/1", ready: (p) => expect(p.getByRole("textbox", { name: "Name" })).toHaveValue("John Doe") },
  { name: "user create", hash: "#/users/create", ready: (p) => expect(p.getByRole("textbox", { name: "Name" })).toBeVisible() },
  {
    name: "post create with validation error",
    hash: "#/posts/create",
    ready: (p) => expect(p.getByRole("textbox", { name: "Title" })).toBeVisible(),
    prepare: async (p) => {
      await p.getByRole("textbox", { name: "Body" }).fill("Only a body");
      await p.getByRole("button", { name: "Save" }).click();
      await expect(p.getByText("Required")).toBeVisible();
    },
  },
  {
    name: "user create with validation error",
    hash: "#/users/create",
    ready: (p) => expect(p.getByRole("textbox", { name: "Name" })).toBeVisible(),
    prepare: async (p) => {
      await p.getByRole("textbox", { name: "Name" }).fill("Jane");
      await p.getByRole("textbox", { name: "Email" }).fill("nope");
      await p.getByRole("button", { name: "Save" }).click();
      await expect(p.getByText("Must be a valid email")).toBeVisible();
    },
  },
  {
    name: "undo notification",
    hash: "#/posts",
    ready: (p) => expect(p.getByRole("row", { name: /Post One/ })).toBeVisible(),
    prepare: async (p) => {
      await p.getByRole("row", { name: /Post Two/ }).getByRole("button", { name: "Delete" }).click();
      await expect(p.getByText("Element deleted")).toBeVisible();
    },
  },
];

for (const theme of THEMES) {
  test.describe(`@a11y measured contrast, ${theme} theme`, () => {
    test.skip(({ browserName }) => browserName !== "chromium", "pixel measurement runs in Chromium only");
    test.use({
      storageState: {
        cookies: [],
        origins: [
          {
            origin: "http://localhost:5199",
            localStorage: [{ name: "RaStore.theme", value: JSON.stringify(theme) }],
          },
        ],
      },
    });

    for (const screen of SCREENS) {
      test(`${screen.name}: every text and icon meets WCAG AA`, async ({ page, api }, testInfo) => {
        if (screen.fullPage) api.seed({ posts: makePosts(25), users: seedUsers.map((u) => ({ ...u })) } as unknown as Seed);
        await page.goto(`/${screen.hash}`);
        await screen.ready(page);
        await screen.prepare?.(page);
        await settle(page);

        const items = await measureContrast(page);
        await testInfo.attach(`${theme} ${screen.name}: measured contrast`, {
          body: JSON.stringify(
            items.map((i) => ({ ...i, pass: i.exempt || i.ratio >= i.required })),
            null,
            2,
          ),
          contentType: "application/json",
        });
        expect(items.length, "nothing was measured").toBeGreaterThan(5);
        expect(
          failing(items).map((i) => `${i.selector} "${i.text}" ${i.ratio}:1 < ${i.required}:1 (${i.foreground})`),
        ).toEqual([]);
      });
    }
  });
}
