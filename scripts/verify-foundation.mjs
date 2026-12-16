// Run with Node 22+: node --experimental-strip-types scripts/verify-foundation.mjs
// Isolated logic checks; this does not replace browser, SSR, build or RLS tests.
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import { queryPolicy, tenantQueryKey } from "../src/lib/query-policy.ts";

assert.notDeepEqual(tenantQueryKey("u1", "t1", "agenda"), tenantQueryKey("u1", "t2", "agenda"));
assert.notDeepEqual(tenantQueryKey("u1", "t1", "agenda"), tenantQueryKey("u2", "t1", "agenda"));
assert.throws(() => tenantQueryKey("", "t1", "agenda"));
assert.throws(() => tenantQueryKey("u1", "", "agenda"));
assert.equal(queryPolicy.critical, 0);
console.log("Query policy: 5 assertions passed");

const handlers = {};
const added = [];
const deleted = [];
const offline = new Response("offline");
const online = new Response("network");
let fail = false;
const origin = "https://test.example";

vm.runInNewContext(fs.readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
  self: { location: { origin }, addEventListener: (name, fn) => (handlers[name] = fn) },
  caches: {
    open: async (name) => ({
      add: async (req) => added.push([name, req]),
      match: async (url) => (url === "/offline.html" ? offline : undefined),
    }),
    keys: async () => ["symgo-offline-v0", "symgo-offline-v1", "other"],
    delete: async (name) => deleted.push(name),
  },
  Request: class {
    constructor(url, options) {
      this.url = url;
      this.options = options;
    }
  },
  URL,
  Response,
  fetch: async () => {
    if (fail) throw Error("offline");
    return online;
  },
});

let pending;
handlers.install({ waitUntil: (promise) => (pending = promise) });
await pending;
assert.equal(added.length, 1);
assert.equal(added[0][1].url, "/offline.html");
assert.equal(added[0][1].options.credentials, "omit");

handlers.activate({ waitUntil: (promise) => (pending = promise) });
await pending;
assert.deepEqual(deleted, ["symgo-offline-v0"]);

function request(method, mode, url) {
  let result;
  handlers.fetch({ request: { method, mode, url }, respondWith: (promise) => (result = promise) });
  return result;
}

assert.equal(request("POST", "navigate", origin + "/sale"), undefined);
assert.equal(request("GET", "cors", origin + "/api"), undefined);
assert.equal(request("GET", "navigate", "https://other.example/"), undefined);
assert.equal(await request("GET", "navigate", origin + "/private"), online);
fail = true;
assert.equal(await request("GET", "navigate", origin + "/private"), offline);
assert.equal(added.length, 1);
console.log("Service worker isolated mock: 10 assertions passed");
