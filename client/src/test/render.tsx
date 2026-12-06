import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { db } from "./msw/handlers";

// Renders the whole app on the given hash route against the MSW-backed API.
export function renderApp(hash = "#/posts") {
  window.location.hash = hash;
  const user = userEvent.setup();
  const view = render(<App />);
  return { user, db, ...view };
}

// jsdom has no matchMedia: report every max-width query as matching, i.e. a phone.
export function stubPhone(vi: { stubGlobal: (name: string, value: unknown) => unknown }) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

// Test helpers around the shared MSW-backed db.
export function listRequests(resource: string) {
  return db.requests.filter((r) => r.method === "GET" && r.pathname === `/api/${resource}`);
}

export function writeRequests() {
  return db.requests.filter((r) => r.method !== "GET");
}
