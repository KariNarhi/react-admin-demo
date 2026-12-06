import { test as base, expect, type Page, type Route } from "@playwright/test";
import { makeSeed } from "../src/test/fixtures";
import { createStore, type Seed, type Store } from "../src/test/mockApi/store";

export interface Api {
  store: Store;
  requests: Store["requests"];
  // Replace the data (call before page.goto).
  seed: (seed: Seed) => void;
  // Requests that no route knew; the fixture fails the test if there are any.
  unknown: string[];
}

export function mockApi(page: Page, seed: Seed = makeSeed() as unknown as Seed): Promise<Api> {
  const store = createStore(seed);
  const unknown: string[] = [];

  const handler = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!/^\/api\/(posts|users)(\/[^/]+)?$/.test(url.pathname)) {
      unknown.push(`${request.method()} ${url.pathname}`);
      await route.fulfill({ status: 599, body: "unhandled" });
      return;
    }
    const result = store.handle({
      method: request.method(),
      url: request.url(),
      headers: request.headers(),
      body: request.postData(),
    });
    await route.fulfill({
      status: result.status,
      headers: {
        "Content-Type": "application/json",
        // Same-origin, but keep the header readable like the real adapter does.
        "Access-Control-Expose-Headers": "Content-Range",
        ...result.headers,
      },
      body: JSON.stringify(result.body),
    });
  };

  return page
    .route((url) => url.pathname.startsWith("/api/"), handler)
    .then(() => ({
      store,
      requests: store.requests,
      seed: (next) => store.reset(next),
      unknown,
    }));
}

export const test = base.extend<{ api: Api }>({
  // The callback is named `provide`, not `use`, to keep oxlint's rules-of-hooks quiet.
  api: [
    async ({ page }, provide) => {
      const api = await mockApi(page);
      await provide(api);
      expect(api.unknown, "requests nothing was mocked for").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
