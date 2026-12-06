import { http, HttpResponse, type JsonBodyType } from "msw";
import { makeSeed } from "../fixtures";
import { createStore, type Seed } from "../mockApi/store";

export const db = createStore(makeSeed() as unknown as Seed);

export function resetDb(seed: Seed = makeSeed() as unknown as Seed) {
  db.reset(seed);
}

async function respond(request: Request) {
  const text = request.method === "GET" || request.method === "DELETE" ? null : await request.text();
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  const result = db.handle({ method: request.method, url: request.url, headers, body: text });
  return HttpResponse.json(result.body as JsonBodyType, { status: result.status, headers: result.headers });
}

// Relative URLs resolve against the jsdom location (http://localhost:3000/).
export const handlers = [
  http.get("/api/:resource", ({ request }) => respond(request)),
  http.get("/api/:resource/:id", ({ request }) => respond(request)),
  http.post("/api/:resource", ({ request }) => respond(request)),
  http.put("/api/:resource/:id", ({ request }) => respond(request)),
  http.delete("/api/:resource/:id", ({ request }) => respond(request)),
];
