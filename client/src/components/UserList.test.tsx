import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { resetDb } from "../test/msw/handlers";
import { listRequests, renderApp, stubPhone, writeRequests } from "../test/render";
import type { Seed } from "../test/mockApi/store";

describe("UserList", () => {
  it("requests users with sort, range and filter and shows the total", async () => {
    renderApp("#/users");
    await screen.findByText("John Doe");

    const first = listRequests("users")[0];
    expect(first?.searchParams.get("sort")).toBe('["id","ASC"]');
    expect(first?.searchParams.get("range")).toBe("[0,9]");
    expect(first?.searchParams.get("filter")).toBe("{}");
    expect(await screen.findByText("1-1 of 1")).toBeInTheDocument();
  });

  it("renders the email as a mailto link", async () => {
    renderApp("#/users");

    expect(await screen.findByRole("link", { name: "john@doe.com" })).toHaveAttribute(
      "href",
      "mailto:john@doe.com",
    );
  });

  it("shows the empty state", async () => {
    resetDb({ posts: [], users: [] } as unknown as Seed);
    renderApp("#/users");

    expect(await screen.findByText(/No .* yet\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create/i })).toHaveAttribute("href", "#/users/create");
  });

  it("deletes with undo and sends no DELETE", async () => {
    const { user } = renderApp("#/users");
    const row = await screen.findByRole("row", { name: /John Doe/ });
    await user.click(within(row).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Element deleted")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("John Doe")).toBeInTheDocument();
    expect(writeRequests()).toEqual([]);
  });

  it("renders cards on phones (name primary, email secondary) and opens the edit page", async () => {
    stubPhone(vi);
    const { user } = renderApp("#/users");

    expect(await screen.findByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("john@doe.com")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);

    await user.click(screen.getByText("John Doe"));
    await waitFor(() => expect(window.location.hash).toBe("#/users/1"));
  });
});
