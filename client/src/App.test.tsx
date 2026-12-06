import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import i18next from "./i18n";
import { renderApp, stubPhone } from "./test/render";

describe("App", () => {
  it("lists posts", async () => {
    renderApp("#/posts");

    expect(await screen.findByText("Post One")).toBeInTheDocument();
    expect(screen.getByText("Post Two")).toBeInTheDocument();
  });

  it("lists users", async () => {
    renderApp("#/users");

    expect(await screen.findByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("john@doe.com")).toBeInTheDocument();
  });

  it("renders the UI in Finnish", async () => {
    await i18next.changeLanguage("fi");
    renderApp("#/posts");

    expect(await screen.findByText("Post One")).toBeInTheDocument();
    expect(screen.getAllByText("Otsikko").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Muokkaa").length).toBeGreaterThan(0);
    expect(screen.queryByText("Title")).not.toBeInTheDocument();
  });

  it("shows the app title in the app bar", async () => {
    renderApp("#/posts");

    expect((await screen.findAllByText("Vice City Admin")).length).toBeGreaterThan(0);
  });

  it("renders the lists as cards on phones", async () => {
    stubPhone(vi);
    renderApp("#/posts");

    expect(await screen.findByText("Post One")).toBeInTheDocument();
    expect(screen.queryByText("Title")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });

  describe("layout", () => {
    it("renders the brand as a span, leaving the page title as the only heading", async () => {
      renderApp("#/posts");
      await screen.findByText("Post One");

      const banner = screen.getByRole("banner");
      const brand = within(banner).getByText("Vice City Admin");
      expect(brand.tagName).toBe("SPAN");
      const headings = within(banner).getAllByRole("heading");
      expect(headings).toHaveLength(1);
      expect(headings[0]).toHaveTextContent("Posts");
    });

    it("keeps the brand in Finnish", async () => {
      await i18next.changeLanguage("fi");
      renderApp("#/posts");
      await screen.findByText("Post One");

      expect(within(screen.getByRole("banner")).getByText("Vice City Admin")).toBeInTheDocument();
    });

    it("has a locale button and a theme toggle", async () => {
      renderApp("#/posts");
      await screen.findByText("Post One");

      expect(screen.getByRole("button", { name: "English" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Toggle light/dark mode" }),
      ).toBeInTheDocument();
    });
  });

  describe("language", () => {
    it("switches language through the UI and stores the choice", async () => {
      const { user } = renderApp("#/posts");
      await screen.findByText("Post One");

      await user.click(screen.getByRole("button", { name: "English" }));
      await user.click(await screen.findByRole("menuitem", { name: "Suomi" }));

      expect((await screen.findAllByText("Julkaisut")).length).toBeGreaterThan(0);
      expect(screen.getAllByText("Otsikko").length).toBeGreaterThan(0);
      expect(window.localStorage.getItem("RaStore.locale")).toBe('"fi"');
      expect(document.documentElement.lang).toBe("fi");
    });

    it("restores a saved locale on load", async () => {
      window.localStorage.setItem("RaStore.locale", '"fi"');
      renderApp("#/posts");

      expect(await screen.findByText("Post One")).toBeInTheDocument();
      expect(screen.getAllByText("Otsikko").length).toBeGreaterThan(0);
      await waitFor(() => expect(document.documentElement.lang).toBe("fi"));
    });
  });

  describe("theme", () => {
    it("toggles between light and dark and stores the choice", async () => {
      const { user } = renderApp("#/posts");
      await screen.findByText("Post One");
      const toggle = screen.getByRole("button", { name: "Toggle light/dark mode" });

      await user.click(toggle);
      await waitFor(() => expect(window.localStorage.getItem("RaStore.theme")).toBe('"light"'));

      await user.click(toggle);
      await waitFor(() => expect(window.localStorage.getItem("RaStore.theme")).toBe('"dark"'));
    });

    it("defaults to dark even when the system prefers light", async () => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("prefers-color-scheme: light"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }));
      renderApp("#/posts");
      await screen.findByText("Post One");

      // The dark theme shows the "switch to light" icon.
      expect(screen.getByTestId("Brightness7Icon")).toBeInTheDocument();
      expect(screen.queryByTestId("Brightness4Icon")).not.toBeInTheDocument();
    });
  });
});
