import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "../test/msw/server";
import { renderApp, writeRequests } from "../test/render";

describe("PostEdit", () => {
  it("loads the post, with a read-only id and an ISO date in the date input", async () => {
    renderApp("#/posts/1");

    const title = await screen.findByLabelText(/^Title/);
    await waitFor(() => expect(title).toHaveValue("Post One"));
    expect(screen.getByLabelText("ID")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("ID")).toHaveValue("1");
    expect(screen.getByLabelText("Published")).toHaveValue("2020-10-08");
  });

  it(
    "shows the change at once and sends the PUT after the undo window",
    async () => {
      // Start on the list so react-admin has a cached list to update optimistically.
      const { user, db } = renderApp("#/posts");
      await user.click(
        within(await screen.findByRole("row", { name: /Post One/ })).getByRole("link", { name: "Edit" }),
      );
      const title = await screen.findByLabelText(/^Title/);
      await waitFor(() => expect(title).toHaveValue("Post One"));

      await user.clear(title);
      await user.type(title, "Renamed");
      await user.click(screen.getByRole("button", { name: "Save" }));

      await screen.findByText("Element updated");
      // Back on the list the new title is shown immediately (optimistic update).
      expect(await screen.findByText("Renamed")).toBeInTheDocument();
      expect(writeRequests()).toEqual([]);

      await waitFor(() => expect(writeRequests()).toHaveLength(1), { timeout: 8000 });
      expect(writeRequests()[0]).toMatchObject({
        method: "PUT",
        pathname: "/api/posts/1",
        body: { id: "1", title: "Renamed" },
      });
      expect(db.rows("posts").find((p) => p.id === "1")).toMatchObject({ title: "Renamed" });
    },
    12_000,
  );

  it("blocks saving a cleared title and sends nothing", async () => {
    const { user } = renderApp("#/posts/1");
    const title = await screen.findByLabelText(/^Title/);
    await waitFor(() => expect(title).toHaveValue("Post One"));

    await user.clear(title);
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Required")).toBeInTheDocument();
    // A blocked submit never starts the mutation, so no undo notification either.
    expect(screen.queryByText("Element updated")).not.toBeInTheDocument();
    expect(writeRequests()).toEqual([]);
    expect(window.location.hash).toBe("#/posts/1");
  });

  it("reports a missing post and redirects to the list", async () => {
    renderApp("#/posts/does-not-exist");

    expect(await screen.findByText("Element does not exist")).toBeInTheDocument();
    await waitFor(() => expect(window.location.hash).toBe("#/posts"));
  });

  it(
    "shows an error when the PUT fails and returns the list to server data",
    async () => {
      server.use(
        http.put("/api/posts/1", () => HttpResponse.json({ message: "Write failed" }, { status: 500 })),
      );
      const { user } = renderApp("#/posts");
      await user.click(
        within(await screen.findByRole("row", { name: /Post One/ })).getByRole("link", { name: "Edit" }),
      );
      const title = await screen.findByLabelText(/^Title/);
      await waitFor(() => expect(title).toHaveValue("Post One"));

      await user.clear(title);
      await user.type(title, "Renamed");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(await screen.findByText("Renamed")).toBeInTheDocument();

      expect(await screen.findByText("Write failed", {}, { timeout: 8000 })).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByText("Renamed")).not.toBeInTheDocument());
      expect(screen.getByText("Post One")).toBeInTheDocument();
    },
    12_000,
  );
});
