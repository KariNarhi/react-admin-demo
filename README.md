# React Admin Demo

A [react-admin](https://marmelab.com/react-admin/) 5 demo (React 19, Vite, TypeScript) with a mock REST backend served by json-server.

## Setup

Requires Node.js 22.18 or newer (developed on Node 24); the json-server middleware `range.ts` is loaded directly by Node's built-in TypeScript type stripping. Install dependencies in both the root and `client/`:

> npm install
>
> npm install --prefix client

## Run

Start project (server and client using concurrently):

> npm start

Start json-server (http://localhost:5001, watches `db.json`):

> npm run server

Start React front-end (http://localhost:5173):

> npm run client

The front-end calls `/api/*`; the Vite dev server proxies it to json-server on port 5001.

## Client scripts

Run inside `client/`:

- `npm run typecheck` - `tsc -b` type check
- `npm run build` - type check, then production build to `client/dist`
- `npm run preview` - serve the production build
- `npm run lint` - oxlint
- `npm test` - Vitest, single run (also writes the HTML report, see Testing)
- `npm run test:coverage` - Vitest with v8 coverage and thresholds
- `npm run test:e2e` / `npm run test:a11y` - Playwright (Chromium and Firefox) / only the axe and measured-contrast tests (`@a11y`)
- `npm run test:e2e:preview` - the same Playwright suite against the production build (`vite build` + `vite preview` on port 5199) instead of the dev server
- `npm run test:all` - typecheck, lint, coverage, e2e

Run in the root: `npm run typecheck` type-checks `range.ts` and `test/`; `npm test` runs the `range.ts` tests (`test/`) with Node's built-in test runner. Use `npm test`, not a bare `node --test`: that would also pick up `client/src/**/*.test.ts` (Vitest tests).

## Testing

| Suite | Run (from) | What it covers | Report |
| --- | --- | --- | --- |
| Vitest + Testing Library + MSW | `npm test` (`client/`) | the whole app in jsdom against a mocked REST API, i18n, theme, the mock API store | `client/reports/vitest` (`npm run test:report`) |
| Coverage (v8) | `npm run test:coverage` (`client/`) | the same tests, with thresholds (lines/statements 90, functions 85, branches 80) | `client/coverage/index.html` |
| Playwright | `npm run test:e2e` (`client/`) | CRUD journeys, form validation, list sort/paging, language and theme, phone layout, dates, error/empty states in Chromium and Firefox; `npm run test:e2e:preview` runs it against the production build | `client/playwright-report` (`npm run test:e2e:report`) |
| axe-core + measured contrast | `npm run test:a11y` (`client/`) | WCAG 2.0/2.1 A and AA scans of every screen in the dark and light themes, plus validation errors, open menu, notification, skip link and phone drawer. axe cannot decide colour contrast over the translucent panels, so `e2e/contrast.spec.ts` measures the painted pixels (Chromium) and requires 4.5:1 (3:1 for large text and icons) on every screen | in the Playwright report (the measured ratios and axe's undecidable nodes are attached to each test) |
| node:test | `npm test` (root) | `range.ts` (module format guard, query translation, a real json-server app on an in-memory db) and a read-only check of the `db.json` seed dates | terminal |

First time only: `npm run e2e:install` in `client/` downloads Chromium and Firefox for Playwright.

How the API is faked:

- **Vitest** uses [MSW](https://mswjs.io/) (`client/src/test/msw`). Handlers use relative `/api/...` URLs, resolved against the jsdom URL `http://localhost:3000/`. Any request without a handler fails the test (`onUnhandledFrame`).
- **Playwright** answers `/api/*` with `page.route()` (`client/e2e/fixtures.ts`); only Vite is started, on port 5199. json-server is not used because it ignores query parameters it does not know and `--watch` rewrites the real `db.json` whenever a test mutates data.
- Both share the framework-free in-memory store in `client/src/test/mockApi/store.ts` (sort, range, filter, `Content-Range`, deterministic ids `new-1`, `new-2`, ...), seeded from `client/src/test/fixtures.ts`.
- Time zone: Vitest (`vite.config.ts`) and Playwright pin `Europe/Helsinki`, so a UTC machine cannot hide date bugs.

Known problems that are documented but not fixed (the tests are written around them; no other accessibility exceptions exist):

- react-admin's Datagrid checkboxes put `aria-label` on a wrapping span (axe `aria-prohibited-attr` and `label`); those two rules are ignored for `.select-item` only.
- `LocalesMenuButton` has `aria-controls="simple-menu"`, which points at no element; axe 4.14 does not flag it.

Firefox note: Firefox 159 can crash the page when an `aria-*` ID reference is resolved after React has re-rendered (it also happens without axe, with `element.ariaLabelledByElements`). `e2e/a11y.spec.ts` therefore re-sets the ID-reference attributes before each scan; see the comment there. The a11y specs run without retries.

## Forms

Posts need a title; users need a name and a valid email (react-admin's `required()` and `email()`, translated by `ra-language-*`). react-admin disables Save on a pristine form and blocks the request while a field is invalid.

## Styling

The UI uses a custom GTA VI "Vice City" react-admin / MUI theme in `client/src/theme/viceCity.ts`: a dark variant (default) and a matching light variant, switchable with the sun icon in the app bar. Fonts are self-hosted through `@fontsource` (Bebas Neue, Poppins). Text colours are verified, not assumed: `client/src/theme/viceCity.test.ts` checks the token pairs and `client/e2e/contrast.spec.ts` measures the painted contrast on every screen in both themes (links, text buttons and the UNDO action use one `textButton` colour per mode; the undo notification has an opaque surface). On phones the lists turn into tappable cards (`SimpleList`) and the layout stays free of horizontal scrolling.

## Localization

The UI is available in English and Finnish (switch it from the language menu in the app bar; the choice is remembered). App strings are in `client/src/locales/<lng>/translation.json` and managed with [i18next-cli](https://github.com/i18next/i18next-cli); react-admin's built-in text comes from `ra-language-english` / `ra-language-finnish` through `client/src/i18nProvider.ts`. From `client/`:

> npx i18next-cli@1.97.0 extract   # add new `t()` keys to the locale files
>
> npx i18next-cli@1.97.0 status    # translation progress per language
>
> npx i18next-cli@1.97.0 lint      # check placeholders are kept in translations

Menu and column labels use the hand-written `resources.<name>.*` keys in the same files (the extractor does not see them).

## Notes

json-server is pinned to 0.17 because 1.x dropped `--middlewares`, which `range.ts` uses. `range.ts` is the adapter between json-server and `ra-data-simple-rest`: it rewrites `sort`, `range` and `filter` into json-server's `_sort`/`_order`/`_start`/`_end` and field parameters before the router runs, then sets a real `Content-Range: <resource> <first>-<last>/<total>` header (from `X-Total-Count`, or `<resource> */0` for an empty list) and exposes it to CORS. It is CommonJS (`module.exports`) with erasable TypeScript syntax only, so it must not use `export` or value `import`. Port 5000 is avoided because macOS AirPlay Receiver uses it.
