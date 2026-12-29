/* eslint-disable @typescript-eslint/no-require-imports */
/* Loads the app's TypeScript server modules in plain Node with Supabase, auth and Next stubbed. */
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");
const state = { user: null, db: null, admin: null, revalidated: [], ai: null };

const stubs = {
  "server-only": {},
  "next/headers": { headers: async () => new Map([["host", "localhost:3100"]]) },
  "next/cache": { revalidatePath: (p) => state.revalidated.push(p) },
  "next/navigation": { redirect: (p) => { throw new Error(`redirect ${p}`); } },
  [path.join(root, "lib/auth/session.ts")]: { getCurrentUser: async () => state.user },
  [path.join(root, "lib/supabase/server.ts")]: { createClient: async () => state.db },
  [path.join(root, "lib/supabase/admin.ts")]: { createAdminClient: () => state.admin },
};

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  if (request in stubs) return request;
  if (request.startsWith("@/")) {
    const base = path.join(root, request.slice(2));
    for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return originalResolve.call(this, request, parent, ...rest);
};

const originalLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  const resolved = request in stubs || request.startsWith("@/") ? Module._resolveFilename(request, parent) : request;
  if (resolved in stubs) return stubs[resolved];
  if (resolved === path.join(root, "lib/ai/index.ts")) {
    const real = originalLoad.call(this, request, parent, ...rest);
    return { ...real, getAiProvider: () => state.ai ?? real.getAiProvider() };
  }
  return originalLoad.call(this, request, parent, ...rest);
};

Module._extensions[".ts"] = function (mod, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  mod._compile(outputText, filename);
};

function load(rel) {
  return require(path.join(root, rel));
}

/**
 * A fake Supabase client. `tables` maps a table name to rows (or a function of the call).
 * `rpcs` maps a function name to data (or a function of the args). Every call is recorded.
 */
function fakeDb({ tables = {}, rpcs = {}, files = {} } = {}) {
  const calls = [];

  function builder(schema, table) {
    const call = { schema, table, op: "select", filters: [], payload: undefined, columns: "*" };
    calls.push(call);
    const run = (mode) => {
      const source = tables[table];
      let result = typeof source === "function" ? source(call) : source;
      if (result && result.error) return { data: null, error: result.error, count: null };
      let rows = Array.isArray(result) ? result : result ? [result] : [];
      if (typeof source !== "function") {
        rows = rows.filter((row) => call.filters.every(([kind, col, val]) => {
          if (!(col in row)) return true;
          if (kind === "eq") return row[col] === val;
          if (kind === "neq") return row[col] !== val;
          if (kind === "in") return val.includes(row[col]);
          if (kind === "is") return row[col] === val;
          return true;
        }));
      }
      if (call.range) rows = rows.slice(call.range[0], call.range[1] + 1);
      if (call.limit != null) rows = rows.slice(0, call.limit);
      if (mode === "maybe") return { data: rows[0] ?? null, error: null };
      if (mode === "single") return rows[0] ? { data: rows[0], error: null } : { data: null, error: { code: "PGRST116", message: "no rows" } };
      return { data: rows, error: null, count: rows.length };
    };
    const b = {
      select(columns) { call.columns = columns ?? "*"; return b; },
      insert(p) { call.op = "insert"; call.payload = p; return b; },
      update(p) { call.op = "update"; call.payload = p; return b; },
      upsert(p) { call.op = "upsert"; call.payload = p; return b; },
      delete() { call.op = "delete"; return b; },
      order() { return b; },
      limit(n) { call.limit = n; return b; },
      range(a, z) { call.range = [a, z]; return b; },
      or(expr) { call.filters.push(["or", "", expr]); return b; },
      not(col, op, val) { call.filters.push(["not", col, val]); return b; },
      maybeSingle: async () => run("maybe"),
      single: async () => run("single"),
      then(resolve, reject) { return Promise.resolve(run("many")).then(resolve, reject); },
    };
    for (const kind of ["eq", "neq", "in", "is", "gte", "lte", "gt", "lt", "ilike", "contains"]) {
      b[kind] = (col, val) => { call.filters.push([kind, col, val]); return b; };
    }
    return b;
  }

  function scope(schema) {
    return {
      from: (table) => builder(schema, table),
      rpc: async (name, args) => {
        calls.push({ schema, rpc: name, args });
        const source = rpcs[name];
        const result = typeof source === "function" ? source(args) : source;
        if (result && result.error) return { data: null, error: result.error };
        return { data: result ?? null, error: null };
      },
    };
  }

  return {
    ...scope("public"),
    schema: scope,
    calls,
    storage: {
      from: (bucket) => ({
        upload: async (p, bytes) => { calls.push({ storage: bucket, op: "upload", path: p }); files[p] = bytes; return { data: { path: p }, error: null }; },
        remove: async (paths) => { calls.push({ storage: bucket, op: "remove", paths }); return { data: [], error: null }; },
        download: async (p) => (files[p] ? { data: new Blob([files[p]]), error: null } : { data: null, error: { message: "missing" } }),
        createSignedUrl: async (p) => ({ data: { signedUrl: `https://storage.test/${bucket}/${p}` }, error: null }),
      }),
    },
  };
}

const ids = {
  seeker: "10000000-0000-4000-8000-000000000001",
  client: "10000000-0000-4000-8000-000000000002",
  staff: "10000000-0000-4000-8000-000000000003",
  admin: "10000000-0000-4000-8000-000000000004",
  a: "20000000-0000-4000-8000-00000000000a",
  b: "20000000-0000-4000-8000-00000000000b",
  c: "20000000-0000-4000-8000-00000000000c",
};

function setup(role, db = {}, admin = {}) {
  state.user = role ? { id: ids[role], email: `${role}@test.dev`, role, fullName: `Test ${role}` } : null;
  state.db = fakeDb(db);
  state.admin = fakeDb(admin);
  state.revalidated = [];
  state.ai = null;
  return state.db;
}

module.exports = { load, setup, state, ids, fakeDb };
