import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import i18next from "../i18n";
import { server } from "../test/msw/server";
import { renderApp, writeRequests } from "../test/render";

describe("UserCreate", () => {
  it("posts the form as JSON and opens the new user", async () => {
    const { user } = renderApp("#/users/create");

    await user.type(await screen.findByLabelText(/^Name/), "Jane Roe");
    await user.type(screen.getByLabelText(/^Email/), "jane@roe.com");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Element created")).toBeInTheDocument();
    expect(writeRequests()[0]).toMatchObject({
      method: "POST",
      pathname: "/api/users",
      body: { name: "Jane Roe", email: "jane@roe.com" },
    });
    await waitFor(() => expect(window.location.hash).toBe("#/users/new-1"));
  });

  it("shows the server's error and stays on the create page", async () => {
    server.use(
      http.post("/api/users", () => HttpResponse.json({ message: "Email taken" }, { status: 400 })),
    );
    const { user } = renderApp("#/users/create");

    await user.type(await screen.findByLabelText(/^Name/), "Jane");
    await user.type(screen.getByLabelText(/^Email/), "jane@roe.com");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Email taken")).toBeInTheDocument();
    expect(window.location.hash).toBe("#/users/create");
  });

  it("blocks a missing name or email and an invalid email, and sends nothing", async () => {
    const { user } = renderApp("#/users/create");

    // react-admin disables Save on a pristine form, so start with the name only.
    await user.type(await screen.findByLabelText(/^Name/), "Jane");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Required")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute("aria-invalid", "true");

    await user.type(screen.getByLabelText(/^Email/), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Must be a valid email")).toBeInTheDocument();

    expect(writeRequests()).toEqual([]);
    expect(window.location.hash).toBe("#/users/create");
  });

  it("shows the validation messages in Finnish", async () => {
    await i18next.changeLanguage("fi");
    const { user } = renderApp("#/users/create");

    await user.type(await screen.findByLabelText(/^Nimi/), "Jane");
    await user.click(screen.getByRole("button", { name: "Tallenna" }));
    expect(await screen.findByText("Pakollinen")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Sähköposti/), "x");
    await user.click(screen.getByRole("button", { name: "Tallenna" }));
    expect(await screen.findByText("Sähköpostin täytyy olla kelvollinen")).toBeInTheDocument();
    expect(writeRequests()).toEqual([]);
  });

  it("is translated to Finnish", async () => {
    await i18next.changeLanguage("fi");
    renderApp("#/users/create");

    expect(await screen.findByText("Luo käyttäjä")).toBeInTheDocument();
  });
});
