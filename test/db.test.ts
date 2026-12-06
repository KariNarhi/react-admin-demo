// CommonJS on purpose, like range.test.ts (see there).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

// Read-only: json-server --watch rewrites db.json when the API is written to, so
// the client tests use a frozen copy (client/src/test/fixtures.ts). This only
// guards the seed data the dev server really serves.
const db = JSON.parse(readFileSync(join(__dirname, "..", "db.json"), "utf8")) as {
  posts: { id?: string; title: string; publishedAt: string }[];
  users: { name: string; email: string }[];
};

describe("db.json seed data", () => {
  it("stores publishedAt as an ISO date, which <input type=date> and the list can parse", () => {
    // "10/08/2020" parses as a local date in the list but is rejected by the date input.
    for (const post of db.posts) {
      assert.match(post.publishedAt, /^\d{4}-\d{2}-\d{2}$/, post.title);
      assert.ok(!Number.isNaN(Date.parse(post.publishedAt)), post.title);
    }
  });

  it("only has users that pass the form's email validation shape", () => {
    for (const user of db.users) assert.match(user.email, /^[^@\s]+@[^@\s]+$/, user.name);
  });
});
