// A framework-free in-memory REST backend that speaks the dialect of
// ra-data-simple-rest. Shared by MSW (Vitest) and page.route (Playwright).

export type Row = { id: string } & Record<string, unknown>;
export type Seed = Record<string, readonly Row[]>;

export interface LoggedRequest {
  method: string;
  pathname: string;
  searchParams: URLSearchParams;
  headers: Record<string, string>;
  body: unknown;
}

export interface ApiRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string | null;
}

export interface ApiResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

export interface ListResult {
  data: Row[];
  contentRange: string;
}

const clone = <T>(value: T): T => structuredClone(value);

const parseJson = (value: string | null): unknown => {
  if (value === null) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

function compare(a: unknown, b: unknown): number {
  const na = Number(a);
  const nb = Number(b);
  if (typeof a !== "object" && typeof b !== "object" && !Number.isNaN(na) && !Number.isNaN(nb) && a !== "" && b !== "") {
    return na - nb;
  }
  return String(a).localeCompare(String(b));
}

export function createStore(seed: Seed) {
  let tables: Record<string, Row[]> = {};
  let nextId = 1;
  const requests: LoggedRequest[] = [];

  const reset = (next: Seed) => {
    tables = Object.fromEntries(
      Object.entries(next).map(([name, rows]) => [name, clone([...rows]) as Row[]]),
    );
    nextId = 1;
    requests.length = 0;
  };
  reset(seed);

  const notFound = (message: string): ApiResponse => ({
    status: 404,
    headers: {},
    body: { message },
  });

  function list(resource: string, url: URL): ListResult | undefined {
    const rows = tables[resource];
    if (!rows) return undefined;

    let result = [...rows];

    const filter = parseJson(url.searchParams.get("filter"));
    if (filter && typeof filter === "object" && !Array.isArray(filter)) {
      for (const [field, expected] of Object.entries(filter)) {
        result = result.filter((row) => {
          const actual = row[field];
          return Array.isArray(expected)
            ? expected.map(String).includes(String(actual))
            : String(actual) === String(expected);
        });
      }
    }

    const sort = parseJson(url.searchParams.get("sort"));
    if (Array.isArray(sort) && typeof sort[0] === "string") {
      const field = sort[0];
      const direction = String(sort[1]).toUpperCase() === "DESC" ? -1 : 1;
      result.sort((a, b) => direction * compare(a[field], b[field]));
    }

    const total = result.length;
    const range = parseJson(url.searchParams.get("range"));
    let start = 0;
    if (Array.isArray(range) && Number.isInteger(range[0]) && Number.isInteger(range[1])) {
      start = range[0];
      result = result.slice(range[0], range[1] + 1);
    }

    const contentRange =
      result.length === 0
        ? `${resource} */${total}`
        : `${resource} ${start}-${start + result.length - 1}/${total}`;
    return { data: clone(result), contentRange };
  }

  function get(resource: string, id: string): Row | undefined {
    const row = tables[resource]?.find((r) => r.id === id);
    return row ? clone(row) : undefined;
  }

  function create(resource: string, body: Record<string, unknown>): Row | undefined {
    const rows = tables[resource];
    if (!rows) return undefined;
    const row = { ...clone(body), id: `new-${nextId++}` } as Row;
    rows.push(row);
    return clone(row);
  }

  // PUT replaces the record but keeps its id.
  function update(resource: string, id: string, body: Record<string, unknown>): Row | undefined {
    const rows = tables[resource];
    const index = rows?.findIndex((r) => r.id === id) ?? -1;
    if (!rows || index === -1) return undefined;
    const row = { ...clone(body), id } as Row;
    rows[index] = row;
    return clone(row);
  }

  function remove(resource: string, id: string): Row | undefined {
    const rows = tables[resource];
    const index = rows?.findIndex((r) => r.id === id) ?? -1;
    if (!rows || index === -1) return undefined;
    const [removed] = rows.splice(index, 1);
    return removed ? clone(removed) : undefined;
  }

  // Handles one request as the json-server + range.ts backend would, and logs it.
  function handle(request: ApiRequest): ApiResponse {
    const url = new URL(request.url, "http://localhost");
    const method = request.method.toUpperCase();
    const text = request.body ?? "";
    const body = text ? (parseJson(text) ?? text) : undefined;
    requests.push({
      method,
      pathname: url.pathname,
      searchParams: new URLSearchParams(url.searchParams),
      headers: Object.fromEntries(
        Object.entries(request.headers).map(([k, v]) => [k.toLowerCase(), v]),
      ),
      body,
    });

    const [, resource = "", rawId] = url.pathname.replace(/^\/api/, "").split("/");
    const id = rawId === undefined ? undefined : decodeURIComponent(rawId);
    if (!tables[resource]) return notFound(`Unknown resource "${resource}"`);

    if (id === undefined) {
      if (method === "GET") {
        const result = list(resource, url);
        if (!result) return notFound(`Unknown resource "${resource}"`);
        return {
          status: 200,
          headers: { "Content-Range": result.contentRange },
          body: result.data,
        };
      }
      if (method === "POST") {
        const row = create(resource, (body ?? {}) as Record<string, unknown>);
        return { status: 201, headers: {}, body: row };
      }
    } else {
      const row =
        method === "GET"
          ? get(resource, id)
          : method === "PUT"
            ? update(resource, id, (body ?? {}) as Record<string, unknown>)
            : method === "DELETE"
              ? remove(resource, id)
              : undefined;
      if (method !== "GET" && method !== "PUT" && method !== "DELETE") {
        return { status: 405, headers: {}, body: { message: "Method not allowed" } };
      }
      if (!row) return notFound(`${resource} ${id} not found`);
      return { status: 200, headers: {}, body: row };
    }
    return { status: 405, headers: {}, body: { message: "Method not allowed" } };
  }

  return {
    requests,
    reset,
    list,
    get,
    create,
    update,
    remove,
    handle,
    // A deep copy of the current tables, for assertions.
    snapshot: () => clone(tables),
    rows: (resource: string) => clone(tables[resource] ?? []),
  };
}

export type Store = ReturnType<typeof createStore>;
