import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { makePosts, makeSeed } from "../test/fixtures";
import { resetDb } from "../test/msw/handlers";
import { server } from "../test/msw/server";
import { listRequests, renderApp, stubPhone, writeRequests } from "../test/render";
import type { Seed } from "../test/mockApi/store";

const seedMany = (n: number) =>
  resetDb({ posts: makePosts(n), users: makeSeed().users } as unknown as Seed);

describe("PostList", () => {
  it("requests the first page with sort, range, filter and a Range header", async () => {
    renderApp("#/posts");
    await screen.findByText("Post One");

    const first = listRequests("posts")[0];
    expect(first?.searchParams.get("sort")).toBe('["id","ASC"]');
    expect(first?.searchParams.get("range")).toBe("[0,9]");
    expect(first?.searchParams.get("filter")).toBe("{}");
    expect(first?.headers.range).toBe("posts=0-9");
  });

  it("shows the total from Content-Range", async () => {
    renderApp("#/posts");
    await screen.findByText("Post One");

    expect(await screen.findByText("1-4 of 4")).toBeInTheDocument();
  });

  it("paginates and changes the page size", async () => {
    seedMany(25);
    const { user } = renderApp("#/posts");
    expect(await screen.findByText("1-10 of 25")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(await screen.findByText("11-20 of 25")).toBeInTheDocument();
    // react-admin also prefetches neighbouring pages, so the page is not necessarily the last request.
    await waitFor(() =>
      expect(listRequests("posts").map((r) => r.searchParams.get("range"))).toContain("[10,19]"),
    );

    await user.click(screen.getByRole("combobox", { name: /rows per page/i }));
    await user.click(await screen.findByRole("option", { name: "25" }));
    await waitFor(() =>
      expect(listRequests("posts").map((r) => r.searchParams.get("range"))).toContain("[0,24]"),
    );
    expect(await screen.findByText("1-25 of 25")).toBeInTheDocument();
  });

  it("sorts by a column, ascending then descending", async () => {
    const { user } = renderApp("#/posts");
    await screen.findByText("Post One");

    await user.click(screen.getByRole("button", { name: "Sort by title ascending" }));
    await waitFor(() =>
      expect(listRequests("posts").at(-1)?.searchParams.get("sort")).toBe('["title","ASC"]'),
    );

    await user.click(await screen.findByRole("button", { name: "Sort by title descending" }));
    await waitFor(() =>
      expect(listRequests("posts").at(-1)?.searchParams.get("sort")).toBe('["title","DESC"]'),
    );
  });

  it("shows an alert when the Content-Range header is missing", async () => {
    server.use(http.get("/api/posts", () => HttpResponse.json([])));
    renderApp("#/posts");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The Content-Range header is missing");
  });

  it("shows the server's error message on a 500", async () => {
    server.use(
      http.get("/api/posts", () => HttpResponse.json({ message: "Database down" }, { status: 500 })),
    );
    renderApp("#/posts");

    expect(await screen.findByText("Database down")).toBeInTheDocument();
  });

  it("shows the empty state with a create link", async () => {
    resetDb({ posts: [], users: makeSeed().users } as unknown as Seed);
    renderApp("#/posts");

    expect(await screen.findByText(/No .* yet\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create/i })).toHaveAttribute("href", "#/posts/create");
  });

  it("deletes a row optimistically and restores it on UNDO without sending DELETE", async () => {
    const { user } = renderApp("#/posts");
    await screen.findByText("Post Two");

    const row = screen.getByRole("row", { name: /Post Two/ });
    await user.click(within(row).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Element deleted")).toBeInTheDocument();
    expect(screen.queryByText("Post Two")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("Post Two")).toBeInTheDocument();
    expect(writeRequests()).toEqual([]);
  });

  it(
    "commits the delete after the notification window",
    async () => {
      const { user, db } = renderApp("#/posts");
      await screen.findByText("Post Two");

      const row = screen.getByRole("row", { name: /Post Two/ });
      await user.click(within(row).getByRole("button", { name: "Delete" }));
      await screen.findByText("Element deleted");

      await waitFor(() => expect(writeRequests()).toHaveLength(1), { timeout: 8000 });
      expect(writeRequests()[0]).toMatchObject({ method: "DELETE", pathname: "/api/posts/2" });
      expect(db.rows("posts").map((p) => p.id)).not.toContain("2");
    },
    10_000,
  );

  it("renders a date-only value as the same calendar date in a non-UTC time zone", async () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("Europe/Helsinki");
    renderApp("#/posts");
    await screen.findByText("Post One");

    const expected = new Date("2020-10-08T00:00:00Z").toLocaleDateString(undefined, {
      timeZone: "UTC",
    });
    const row = screen.getByRole("row", { name: /Post One/ });
    expect(within(row).getByText(expected)).toBeInTheDocument();
  });

  it("renders cards on phones and opens the edit page on click", async () => {
    stubPhone(vi);
    const { user } = renderApp("#/posts");

    expect(await screen.findByText("Post One")).toBeInTheDocument();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const expected = new Date("2020-10-08T00:00:00Z").toLocaleDateString(undefined, {
      timeZone: "UTC",
    });
    expect(screen.getAllByText(expected).length).toBeGreaterThan(0);

    await user.click(screen.getByText("Post One"));
    await waitFor(() => expect(window.location.hash).toBe("#/posts/1"));
  });
});
