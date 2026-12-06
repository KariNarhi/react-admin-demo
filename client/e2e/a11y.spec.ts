import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";

const THEMES = ["dark", "light"] as const;
type Theme = (typeof THEMES)[number];

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const useTheme = (theme: Theme) =>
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

// Known problems in react-admin's own markup (not in this app or its theme),
// excluded node by node so every other rule still applies to those elements:
// - Datagrid row/select-all checkboxes: react-admin puts aria-label on the
//   wrapping <span class="select-item"> (aria-prohibited-attr) and the inner
//   input has no label of its own (label).
// (LocalesMenuButton's aria-controls="simple-menu" points at no element, but axe
// 4.14 does not flag it, so there is deliberately no exclusion for it.)
const KNOWN_LIBRARY_ISSUES: { rule: string; target: string }[] = [
  { rule: "aria-prohibited-attr", target: "select-item" },
  { rule: "label", target: "select-item" },
];

// FIREFOX CRASH WORKAROUND. Firefox 159 segfaults the content process ("Page
// crashed", signal 11) when an ID-reference attribute is resolved after React has
// re-rendered the page, and axe's aria-input-field-name rule does exactly that for
// MUI's rows-per-page combobox (aria-labelledby -> "Rows per page:"). It is not
// axe, the theme or backdrop-filter: with axe out of the picture,
// `combobox.ariaLabelledByElements` crashes the page the same way (8 of 8 runs
// after a delete, i.e. after the optimistic re-render; 0 of 8 on a fresh list),
// and disabling backdrop-filter or color-contrast changed nothing. Re-setting the
// attribute to its own value rebuilds the browser's cached reference and makes the
// lookup safe. The DOM and every axe rule stay exactly as they were.
const ID_REF_ATTRIBUTES = [
  "aria-labelledby",
  "aria-describedby",
  "aria-controls",
  "aria-owns",
  "aria-activedescendant",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
];
const refreshIdRefs = (page: Page) =>
  page.evaluate((attributes) => {
    for (const name of attributes) {
      for (const el of document.querySelectorAll(`[${name}]`)) el.setAttribute(name, el.getAttribute(name) ?? "");
    }
  }, ID_REF_ATTRIBUTES);

// Translucent panels and gradients make axe return "incomplete" for
// color-contrast instead of pass/fail, so a clean run does not prove contrast:
// attach what it could not decide so a human can look at it.
async function scan(page: Page, testInfo: TestInfo, name: string) {
  await refreshIdRefs(page);
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const incomplete = results.incomplete.filter((r) => r.id === "color-contrast");
  await testInfo.attach(
    `${name}: color-contrast incomplete (${incomplete.flatMap((r) => r.nodes).length} nodes)`,
    {
      body: JSON.stringify(
        incomplete.flatMap((r) => r.nodes.map((n) => ({ target: n.target, message: n.any[0]?.message }))),
        null,
        2,
      ),
      contentType: "application/json",
    },
  );

  const ignored: string[] = [];
  const violations = results.violations
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.filter((n) => {
        const known = KNOWN_LIBRARY_ISSUES.some(
          (k) => k.rule === v.id && (n.target.join(" ").includes(k.target) || n.html.includes(k.target)),
        );
        if (known) ignored.push(`${v.id}: ${n.target.join(" ")}`);
        return !known;
      }),
    }))
    .filter((v) => v.nodes.length > 0);
  if (ignored.length > 0) {
    await testInfo.attach(`${name}: known react-admin issues (ignored)`, {
      body: ignored.join("\n"),
      contentType: "text/plain",
    });
  }
  expect(
    violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target), why: v.nodes.map((n) => n.any[0]?.message) })),
    `${name}: axe violations`,
  ).toEqual([]);
}

interface Screen {
  name: string;
  hash: string;
  ready: (page: Page) => Promise<void>;
}

const SCREENS: Screen[] = [
  { name: "posts list", hash: "#/posts", ready: (p) => expect(p.getByRole("row", { name: /Post One/ })).toBeVisible() },
  { name: "post create", hash: "#/posts/create", ready: (p) => expect(p.getByRole("textbox", { name: "Title" })).toBeVisible() },
  { name: "post edit", hash: "#/posts/1", ready: (p) => expect(p.getByRole("textbox", { name: "Title" })).toHaveValue("Post One") },
  { name: "users list", hash: "#/users", ready: (p) => expect(p.getByRole("row", { name: /John Doe/ })).toBeVisible() },
  { name: "user create", hash: "#/users/create", ready: (p) => expect(p.getByRole("textbox", { name: "Name" })).toBeVisible() },
  { name: "user edit", hash: "#/users/1", ready: (p) => expect(p.getByRole("textbox", { name: "Name" })).toHaveValue("John Doe") },
];

// Let MUI's enter transitions finish before measuring colours.
const settle = (page: Page) => page.waitForTimeout(600);

for (const theme of THEMES) {
  test.describe(`@a11y ${theme} theme`, () => {
    useTheme(theme);

    for (const screen of SCREENS) {
      test(`${screen.name} has no WCAG A/AA violations`, async ({ page }, testInfo) => {
        await page.goto(`/${screen.hash}`);
        await screen.ready(page);
        await settle(page);
        await scan(page, testInfo, `${theme} ${screen.name}`);
      });
    }

    test("locales menu open", async ({ page }, testInfo) => {
      await page.goto("/#/posts");
      await expect(page.getByRole("row", { name: /Post One/ })).toBeVisible();
      await page.getByRole("button", { name: "English" }).click();
      await expect(page.getByRole("menuitem", { name: "Suomi" })).toBeVisible();
      await settle(page);
      await scan(page, testInfo, `${theme} locales menu`);
    });

    test("post create with validation error", async ({ page }, testInfo) => {
      await page.goto("/#/posts/create");
      await page.getByRole("textbox", { name: "Body" }).fill("Only a body");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText("Required")).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Title" })).toHaveAttribute("aria-invalid", "true");
      await settle(page);
      await scan(page, testInfo, `${theme} post create error`);
    });

    test("user create with validation error", async ({ page }, testInfo) => {
      await page.goto("/#/users/create");
      await page.getByRole("textbox", { name: "Name" }).fill("Jane");
      await page.getByRole("textbox", { name: "Email" }).fill("not-an-email");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText("Must be a valid email")).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true");
      await settle(page);
      await scan(page, testInfo, `${theme} user create error`);
    });

    test("undo notification visible", async ({ page }, testInfo) => {
      await page.goto("/#/posts");
      await page.getByRole("row", { name: /Post Two/ }).getByRole("button", { name: "Delete" }).click();
      await expect(page.getByText("Element deleted")).toBeVisible();
      await settle(page);
      await scan(page, testInfo, `${theme} undo notification`);
    });

    test("skip link focused", async ({ page }, testInfo) => {
      await page.goto("/#/posts");
      await expect(page.getByRole("row", { name: /Post One/ })).toBeVisible();
      await page.locator("body").press("Tab");
      const skip = page.getByRole("button", { name: "Skip to content" });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
      await settle(page);
      await scan(page, testInfo, `${theme} skip link`);
    });
  });
}

test.describe("@a11y phone drawer", () => {
  useTheme("light");
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu drawer open in light theme", async ({ page }, testInfo) => {
    await page.goto("/#/posts");
    await expect(page.getByText("Post One")).toBeVisible();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("menuitem", { name: "Users" })).toBeVisible();
    await settle(page);
    await scan(page, testInfo, "light phone drawer");
  });
});
