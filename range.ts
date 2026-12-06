import type { NextFunction, Request, RequestHandler, Response } from "express";

// Keep this file free of ESM syntax (export / value import): json-server
// require()s it as CommonJS, and an `export` makes Node load it as an ES module,
// so json-server gets a namespace object instead of a function and refuses to
// start. `import type` is erased and therefore fine. test/range.test.ts guards this.
//
// json-server middleware that makes json-server 0.17 speak the dialect of
// ra-data-simple-rest:
//
//   request   sort=["f","ASC"]  range=[s,e]  filter={...}
//   becomes   _sort=f&_order=asc  _start=s&_end=e+1  field=value (repeated for arrays)
//
//   response  Content-Range: <resource> <start>-<end>/<total>  (also exposed to CORS)
//
// The query is rewritten before json-server's router sees it. The total comes
// from the X-Total-Count header that the router sets when _start/_end are given.

interface TranslatedQuery {
  params: URLSearchParams;
  // First row of the requested range, or null when no range was sent.
  start: number | null;
}

function parseJson(value: string | null): unknown {
  if (value === null) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function translateQuery(search: string | URLSearchParams): TranslatedQuery {
  const input = new URLSearchParams(search);
  const params = new URLSearchParams();
  let start: number | null = null;

  for (const [key, value] of input) {
    if (key !== "sort" && key !== "range" && key !== "filter") {
      params.append(key, value);
    }
  }

  const sort = parseJson(input.get("sort"));
  if (Array.isArray(sort) && typeof sort[0] === "string") {
    params.set("_sort", sort[0]);
    params.set("_order", String(sort[1]).toUpperCase() === "DESC" ? "desc" : "asc");
  }

  const range = parseJson(input.get("range"));
  if (
    Array.isArray(range) &&
    Number.isInteger(range[0]) &&
    Number.isInteger(range[1]) &&
    range[0] >= 0 &&
    range[1] >= range[0]
  ) {
    start = range[0];
    params.set("_start", String(range[0]));
    params.set("_end", String(range[1] + 1)); // react-admin's range is inclusive
  }

  const filter = parseJson(input.get("filter"));
  if (filter !== null && typeof filter === "object" && !Array.isArray(filter)) {
    for (const [field, value] of Object.entries(filter)) {
      if (Array.isArray(value)) {
        for (const item of value) params.append(field, String(item));
      } else if (value !== null && value !== undefined && typeof value !== "object") {
        params.set(field, String(value));
      }
    }
  }

  return { params, start };
}

// "/posts?x=1" -> "posts"; null for item paths ("/posts/1") and the root.
function collectionName(path: string): string | null {
  const segments = path.split("/").filter(Boolean);
  return segments.length === 1 ? (segments[0] ?? null) : null;
}

function formatContentRange(
  resource: string,
  start: number,
  rows: number,
  total: number,
): string {
  return rows === 0
    ? `${resource} */${total}`
    : `${resource} ${start}-${start + rows - 1}/${total}`;
}

// Express's own query parser turns repeated keys into arrays; do the same.
function toQueryObject(params: URLSearchParams): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {};
  for (const [key, value] of params) {
    const current = query[key];
    if (current === undefined) query[key] = value;
    else query[key] = Array.isArray(current) ? [...current, value] : [current, value];
  }
  return query;
}

const middleware: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  if (req.method !== "GET") {
    next();
    return;
  }

  const queryIndex = req.url.indexOf("?");
  const path = queryIndex === -1 ? req.url : req.url.slice(0, queryIndex);
  const resource = collectionName(path);
  if (resource === null) {
    next();
    return;
  }

  const { params, start } = translateQuery(queryIndex === -1 ? "" : req.url.slice(queryIndex + 1));
  const search = params.toString();
  req.url = search ? `${path}?${search}` : path;
  // Express parsed req.query from the original URL before this middleware ran.
  req.query = toQueryObject(params);

  const jsonp = res.jsonp.bind(res);
  res.jsonp = (body?: unknown) => {
    if (Array.isArray(body)) {
      const header = res.getHeader("X-Total-Count");
      const total = header === undefined ? body.length : Number(header);
      res.setHeader("Content-Range", formatContentRange(resource, start ?? 0, body.length, total));
      const exposed = String(res.getHeader("Access-Control-Expose-Headers") ?? "");
      if (!/(^|,\s*)content-range\s*(,|$)/i.test(exposed)) {
        res.setHeader(
          "Access-Control-Expose-Headers",
          exposed ? `${exposed}, Content-Range` : "Content-Range",
        );
      }
    }
    return jsonp(body);
  };

  next();
};

module.exports = middleware;
module.exports.translateQuery = translateQuery;
module.exports.formatContentRange = formatContentRange;
