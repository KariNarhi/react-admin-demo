import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

// CommonJS on purpose (require, not import): range.ts is CommonJS too, and tsc
// (nodenext, no "type" in package.json) treats .ts files as CommonJS. Run from
// the repo root with `npm test` (`node --test test/`).
const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const jsonServer = require("json-server");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const rangeMiddleware = require("../range.ts");
const { translateQuery, formatContentRange } = rangeMiddleware;

const seed = () => ({
  posts: [
    { id: "1", title: "Post One", body: "b", publishedAt: "2020-10-08" },
    { id: "2", title: "Post Two", body: "b", publishedAt: "2020-10-08" },
    { id: "3", title: "Post Three", body: "b", publishedAt: "2020-10-08" },
    { id: "8GksOMJ", title: "Post Four", body: "b", publishedAt: "2020-10-08" },
  ],
  users: [{ id: "1", name: "John Doe", email: "john@doe.com" }],
  empty: [],
});

// json-server require()s range.ts as CommonJS. An `export` (or a value `import`)
// turns the file into an ES module: require() then returns a namespace object and
// json-server fails at startup with "app.use() requires a middleware function".
// These guards fail here instead.
describe("range.ts module format", () => {
  it("exports the middleware function with its helpers attached", () => {
    assert.equal(typeof rangeMiddleware, "function");
    assert.equal(typeof rangeMiddleware.translateQuery, "function");
    assert.equal(typeof rangeMiddleware.formatContentRange, "function");
  });

  it("has no export statements or value imports in the source", () => {
    const source = readFileSync(join(__dirname, "..", "range.ts"), "utf8");
    assert.doesNotMatch(source, /^\s*export\s/m);
    assert.doesNotMatch(source, /^\s*import\s+(?!type\b)/m);
  });
});

describe("translateQuery", () => {
  it("translates sort, range and filter", () => {
    const { params, start } = translateQuery(
      "sort=" + encodeURIComponent('["title","DESC"]') +
        "&range=" + encodeURIComponent("[10,19]") +
        "&filter=" + encodeURIComponent('{"author":"x","id":["1","2"]}'),
    );
    assert.equal(params.get("_sort"), "title");
    assert.equal(params.get("_order"), "desc");
    assert.equal(params.get("_start"), "10");
    assert.equal(params.get("_end"), "20");
    assert.equal(params.get("author"), "x");
    assert.deepEqual(params.getAll("id"), ["1", "2"]);
    assert.equal(start, 10);
    assert.equal(params.has("sort"), false);
    assert.equal(params.has("range"), false);
    assert.equal(params.has("filter"), false);
  });

  it("maps ASC to asc and keeps q and unknown params", () => {
    const { params, start } = translateQuery(
      'sort=["id","ASC"]&filter={"q":"two"}&other=1',
    );
    assert.equal(params.get("_order"), "asc");
    assert.equal(params.get("q"), "two");
    assert.equal(params.get("other"), "1");
    assert.equal(params.has("_start"), false);
    assert.equal(start, null);
  });

  it("ignores malformed values", () => {
    const { params, start } = translateQuery("sort=oops&range=[3&filter=[1]");
    assert.equal(params.toString(), "");
    assert.equal(start, null);
  });
});

describe("formatContentRange", () => {
  it("formats rows and the empty case", () => {
    assert.equal(formatContentRange("posts", 0, 4, 4), "posts 0-3/4");
    assert.equal(formatContentRange("posts", 10, 5, 25), "posts 10-14/25");
    assert.equal(formatContentRange("posts", 0, 0, 0), "posts */0");
  });
});

describe("range middleware behind json-server", () => {
  let server: Server;
  let base = "";

  before(async () => {
    // An in-memory object db: json-server never touches the real db.json.
    const app = jsonServer.create();
    app.use(jsonServer.defaults({ logger: false, noGzip: true }));
    app.use(rangeMiddleware);
    app.use(jsonServer.router(seed()));
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const list = async (resource: string, query: Record<string, unknown> = {}) => {
    const qs = Object.entries(query)
      .map(([k, v]) => `${k}=${encodeURIComponent(JSON.stringify(v))}`)
      .join("&");
    const res = await fetch(`${base}/${resource}${qs ? `?${qs}` : ""}`);
    return { res, body: (await res.json()) as { id: string; title?: string }[] };
  };

  it("sorts, pages and reports the real Content-Range", async () => {
    const { res, body } = await list("posts", {
      sort: ["title", "DESC"],
      range: [0, 1],
      filter: {},
    });
    assert.deepEqual(body.map((p) => p.title), ["Post Two", "Post Three"]);
    assert.equal(res.headers.get("content-range"), "posts 0-1/4");
    assert.match(res.headers.get("access-control-expose-headers") ?? "", /Content-Range/);
    assert.match(res.headers.get("access-control-expose-headers") ?? "", /X-Total-Count/);
  });

  it("serves the second page", async () => {
    const { res, body } = await list("posts", {
      sort: ["title", "ASC"],
      range: [2, 3],
      filter: {},
    });
    assert.deepEqual(body.map((p) => p.title), ["Post Three", "Post Two"]);
    assert.equal(res.headers.get("content-range"), "posts 2-3/4");
  });

  it("reports a short last page", async () => {
    const { res, body } = await list("posts", {
      sort: ["id", "ASC"],
      range: [3, 9],
      filter: {},
    });
    assert.equal(body.length, 1);
    assert.equal(res.headers.get("content-range"), "posts 3-3/4");
  });

  it("filters by an id array (getMany)", async () => {
    const { res, body } = await list("posts", { filter: { id: ["1", "8GksOMJ"] } });
    assert.deepEqual(body.map((p) => p.id).sort(), ["1", "8GksOMJ"]);
    assert.equal(res.headers.get("content-range"), "posts 0-1/2");
  });

  it("filters by field equality", async () => {
    const { res, body } = await list("posts", {
      filter: { title: "Post One" },
      range: [0, 9],
    });
    assert.deepEqual(body.map((p) => p.id), ["1"]);
    assert.equal(res.headers.get("content-range"), "posts 0-0/1");
  });

  it("reports totals without a range", async () => {
    const posts = await list("posts");
    assert.equal(posts.res.headers.get("content-range"), "posts 0-3/4");
    const users = await list("users", { range: [0, 9], filter: {} });
    assert.equal(users.res.headers.get("content-range"), "users 0-0/1");
  });

  it("reports an empty collection as */0", async () => {
    const { res, body } = await list("empty", { range: [0, 9], filter: {} });
    assert.deepEqual(body, []);
    assert.equal(res.headers.get("content-range"), "empty */0");
  });

  it("leaves item reads and writes untouched", async () => {
    const one = await fetch(`${base}/posts/1`);
    assert.equal(one.status, 200);
    assert.equal(one.headers.get("content-range"), null);

    const created = await fetch(`${base}/users`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Jane", email: "jane@doe.com" }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.headers.get("content-range"), null);
    const { id } = (await created.json()) as { id: string };

    const put = await fetch(`${base}/users/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Jane D", email: "jane@doe.com" }),
    });
    assert.equal(put.status, 200);
    assert.equal(put.headers.get("content-range"), null);

    const del = await fetch(`${base}/users/${id}`, { method: "DELETE" });
    assert.equal(del.status, 200);
    assert.equal(del.headers.get("content-range"), null);

    const users = await list("users", { range: [0, 9] });
    assert.equal(users.res.headers.get("content-range"), "users 0-0/1");
  });
});
