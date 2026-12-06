import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, vi } from "vitest";
import i18next from "./i18n";
import { resetDb } from "./test/msw/handlers";
import { server } from "./test/msw/server";

// Requests that no handler matched. A plain 'error' strategy only rejects the
// fetch, which react-admin turns into a notification, so a test could still
// pass; collecting them lets afterEach fail the test instead.
const unhandled: string[] = [];

beforeAll(() => {
  server.listen({
    onUnhandledFrame: ({ frame, defaults }) => {
      const { request } = frame.data as { request: Request };
      unhandled.push(`${request.method} ${request.url}`);
      defaults.error();
    },
  });
});

afterEach(async () => {
  const seen = unhandled.splice(0);
  // Vitest globals are off, so Testing Library's automatic cleanup is not registered.
  cleanup();
  server.resetHandlers();
  resetDb();
  window.localStorage.clear();
  window.location.hash = "";
  await i18next.changeLanguage("en");
  vi.unstubAllGlobals();
  expect(seen).toEqual([]);
});

afterAll(() => {
  server.close();
});
