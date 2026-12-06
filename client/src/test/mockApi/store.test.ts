import { describe, expect, it } from "vitest";
import { makePosts, makeSeed } from "../fixtures";
import { createStore, type Seed } from "./store";

const seed = (n = 25) => ({ posts: makePosts(n), users: makeSeed().users }) as unknown as Seed;

const get = (store: ReturnType<typeof createStore>, query: string, resource = "posts") =>
  store.handle({ method: "GET", url: `/api/${resource}?${query}`, headers: {} });

const q = (params: { sort?: unknown; range?: unknown; filter?: unknown }) =>
  Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(JSON.stringify(v))}`)
    .join("&");

describe("mock API store", () => {
  it("sorts ascending and descending", () => {
    const store = createStore(seed(4));
    const asc = get(store, q({ sort: ["title", "ASC"] })).body as { title: string }[];
    expect(asc.map((p) => p.title)).toEqual(["Post 01", "Post 02", "Post 03", "Post 04"]);
    const desc = get(store, q({ sort: ["title", "DESC"] })).body as { title: string }[];
    expect(desc.map((p) => p.title)).toEqual(["Post 04", "Post 03", "Post 02", "Post 01"]);
  });

  it("sorts numeric ids numerically", () => {
    const store = createStore(seed(12));
    const rows = get(store, q({ sort: ["id", "ASC"] })).body as { id: string }[];
    expect(rows.slice(0, 3).map((r) => r.id)).toEqual(["1", "2", "3"]);
    expect(rows[11]?.id).toBe("12");
  });

  it("slices ranges inclusively", () => {
    const store = createStore(seed());
    const res = get(store, q({ sort: ["id", "ASC"], range: [10, 19], filter: {} }));
    expect((res.body as unknown[]).length).toBe(10);
    expect((res.body as { id: string }[])[0]?.id).toBe("11");
    expect(res.headers["Content-Range"]).toBe("posts 10-19/25");
  });

  it("formats a short last page and an empty list", () => {
    const store = createStore(seed());
    expect(get(store, q({ range: [20, 29] })).headers["Content-Range"]).toBe("posts 20-24/25");
    expect(get(store, q({ filter: { title: "nope" }, range: [0, 9] })).headers["Content-Range"]).toBe(
      "posts */0",
    );
  });

  it("filters by field equality and by id arrays", () => {
    const store = createStore(seed());
    const one = get(store, q({ filter: { title: "Post 03" } })).body as { id: string }[];
    expect(one.map((r) => r.id)).toEqual(["3"]);
    const many = get(store, q({ filter: { id: ["2", "5"] } })).body as { id: string }[];
    expect(many.map((r) => r.id).sort()).toEqual(["2", "5"]);
  });

  it("creates with deterministic ids", () => {
    const store = createStore(seed(1));
    const post = (title: string) =>
      store.handle({
        method: "POST",
        url: "/api/posts",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
    expect(post("a")).toMatchObject({ status: 201, body: { id: "new-1", title: "a" } });
    expect(post("b").body).toMatchObject({ id: "new-2" });
    expect(store.rows("posts")).toHaveLength(3);
  });

  it("updates by replacing the record but keeping the id, and deletes", () => {
    const store = createStore(seed(2));
    const put = store.handle({
      method: "PUT",
      url: "/api/posts/1",
      headers: {},
      body: JSON.stringify({ id: "ignored", title: "New" }),
    });
    expect(put.body).toEqual({ id: "1", title: "New" });
    const del = store.handle({ method: "DELETE", url: "/api/posts/2", headers: {} });
    expect(del.body).toMatchObject({ id: "2", title: "Post 02" });
    expect(store.rows("posts").map((r) => r.id)).toEqual(["1"]);
  });

  it("answers 404 with a message for unknown resources and ids", () => {
    const store = createStore(seed(1));
    expect(store.handle({ method: "GET", url: "/api/nope", headers: {} })).toMatchObject({
      status: 404,
      body: { message: expect.any(String) },
    });
    expect(store.handle({ method: "GET", url: "/api/posts/999", headers: {} }).status).toBe(404);
    expect(store.handle({ method: "PUT", url: "/api/posts/999", headers: {}, body: "{}" }).status).toBe(404);
  });

  it("logs requests and resets", () => {
    const store = createStore(seed(1));
    store.handle({ method: "GET", url: "/api/posts?sort=%5B%22id%22%2C%22ASC%22%5D", headers: { Range: "posts=0-9" } });
    expect(store.requests).toHaveLength(1);
    expect(store.requests[0]).toMatchObject({
      method: "GET",
      pathname: "/api/posts",
      headers: { range: "posts=0-9" },
    });
    expect(store.requests[0]?.searchParams.get("sort")).toBe('["id","ASC"]');
    store.reset(seed(3));
    expect(store.requests).toHaveLength(0);
    expect(store.rows("posts")).toHaveLength(3);
  });
});
