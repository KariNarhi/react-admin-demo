import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import i18next from "../i18n";
import { server } from "../test/msw/server";
import { renderApp, writeRequests } from "../test/render";

describe("PostCreate", () => {
  it("posts the form as JSON and opens the new post", async () => {
    const { user, db } = renderApp("#/posts/create");

    await user.type(await screen.findByLabelText(/^Title/), "Brand new");
    await user.type(screen.getByLabelText("Body"), "Some body");
    fireEvent.change(screen.getByLabelText("Published"), { target: { value: "2024-01-15" } });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Element created")).toBeInTheDocument();
    const [request] = writeRequests();
    expect(request).toMatchObject({
      method: "POST",
      pathname: "/api/posts",
      body: { title: "Brand new", body: "Some body", publishedAt: "2024-01-15" },
    });
    expect(request?.headers["content-type"]).toContain("application/json");
    await waitFor(() => expect(window.location.hash).toBe("#/posts/new-1"));
    expect(db.rows("posts").at(-1)).toMatchObject({ id: "new-1", title: "Brand new" });
  });

  it("shows the server's error and stays on the create page", async () => {
    server.use(
      http.post("/api/posts", () => HttpResponse.json({ message: "Title taken" }, { status: 400 })),
    );
    const { user } = renderApp("#/posts/create");

    await user.type(await screen.findByLabelText(/^Title/), "Dup");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Title taken")).toBeInTheDocument();
    expect(window.location.hash).toBe("#/posts/create");
  });

  it("blocks a missing title and sends nothing", async () => {
    const { user } = renderApp("#/posts/create");

    // react-admin disables Save on a pristine form, so make it dirty without a title.
    await user.type(await screen.findByLabelText(/^Body/), "Only a body");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Required")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toHaveAttribute("aria-invalid", "true");
    expect(writeRequests()).toEqual([]);
    expect(window.location.hash).toBe("#/posts/create");

    await user.type(screen.getByLabelText(/^Title/), "Now valid");
    await waitFor(() => expect(screen.queryByText("Required")).not.toBeInTheDocument());
  });

  it("shows the required message in Finnish", async () => {
    await i18next.changeLanguage("fi");
    const { user } = renderApp("#/posts/create");

    await user.type(await screen.findByLabelText(/^Sisältö/), "x");
    await user.click(screen.getByRole("button", { name: "Tallenna" }));
    expect(await screen.findByText("Pakollinen")).toBeInTheDocument();
    expect(writeRequests()).toEqual([]);
  });

  it("is translated to Finnish", async () => {
    await i18next.changeLanguage("fi");
    renderApp("#/posts/create");

    expect(await screen.findByText("Luo julkaisu")).toBeInTheDocument();
    expect(screen.getByLabelText("Julkaistu")).toBeInTheDocument();
  });
});
