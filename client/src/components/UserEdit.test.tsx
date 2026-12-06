import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp, writeRequests } from "../test/render";

describe("UserEdit", () => {
  it("loads the user with a read-only id", async () => {
    renderApp("#/users/1");

    const name = await screen.findByLabelText(/^Name/);
    await waitFor(() => expect(name).toHaveValue("John Doe"));
    expect(screen.getByLabelText(/^Email/)).toHaveValue("john@doe.com");
    expect(screen.getByLabelText("ID")).toHaveAttribute("readonly");
  });

  it("blocks a cleared name and an invalid email, and sends nothing", async () => {
    const { user } = renderApp("#/users/1");
    const name = await screen.findByLabelText(/^Name/);
    await waitFor(() => expect(name).toHaveValue("John Doe"));
    const email = screen.getByLabelText(/^Email/);

    await user.clear(name);
    await user.clear(email);
    await user.type(email, "nope");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Required")).toBeInTheDocument();
    expect(screen.getByText("Must be a valid email")).toBeInTheDocument();
    expect(screen.queryByText("Element updated")).not.toBeInTheDocument();
    expect(writeRequests()).toEqual([]);
    expect(window.location.hash).toBe("#/users/1");
  });

  it("reports a missing user and redirects to the list", async () => {
    renderApp("#/users/nope");

    expect(await screen.findByText("Element does not exist")).toBeInTheDocument();
    await waitFor(() => expect(window.location.hash).toBe("#/users"));
  });

  it(
    "shows the change at once and sends the PUT after the undo window",
    async () => {
      const { user, db } = renderApp("#/users");
      await user.click(
        within(await screen.findByRole("row", { name: /John Doe/ })).getByRole("link", { name: "Edit" }),
      );
      const name = await screen.findByLabelText(/^Name/);
      await waitFor(() => expect(name).toHaveValue("John Doe"));

      await user.clear(name);
      await user.type(name, "Johnny");
      await user.click(screen.getByRole("button", { name: "Save" }));

      expect(await screen.findByText("Johnny")).toBeInTheDocument();
      expect(writeRequests()).toEqual([]);
      await waitFor(() => expect(writeRequests()).toHaveLength(1), { timeout: 8000 });
      expect(writeRequests()[0]).toMatchObject({
        method: "PUT",
        pathname: "/api/users/1",
        body: { id: "1", name: "Johnny", email: "john@doe.com" },
      });
      expect(db.rows("users")[0]).toMatchObject({ name: "Johnny" });
    },
    12_000,
  );
});
