import type { Post, User } from "../types";

// A frozen copy of the shape of ../../db.json. It is deliberately not imported:
// `json-server --watch` rewrites db.json whenever the app mutates data.
export interface Seed {
  posts: Post[];
  users: User[];
}

export const seedPosts: readonly Post[] = Object.freeze([
  { id: "1", title: "Post One", body: "This is the post body", publishedAt: "2020-10-08" },
  { id: "2", title: "Post Two", body: "This is the post body", publishedAt: "2020-10-08" },
  { id: "3", title: "Post Three", body: "This is the post body", publishedAt: "2020-10-08" },
  { id: "8GksOMJ", title: "Post Four", body: "This is body for post 4", publishedAt: "2020-10-08" },
]);

export const seedUsers: readonly User[] = Object.freeze([
  { id: "1", name: "John Doe", email: "john@doe.com" },
]);

export function makeSeed(): Seed {
  return {
    posts: seedPosts.map((p) => ({ ...p })),
    users: seedUsers.map((u) => ({ ...u })),
  };
}

// n posts with ids "1".."n" and sortable, zero-padded titles ("Post 01").
export function makePosts(n: number): Post[] {
  return Array.from({ length: n }, (_, i) => ({
    id: String(i + 1),
    title: `Post ${String(i + 1).padStart(2, "0")}`,
    body: `Body ${i + 1}`,
    publishedAt: "2020-10-08",
  }));
}
