import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test, { beforeEach, afterEach, mock } from "node:test";
import { compileMetrics } from "../compilar-metricas.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const longId = "x".repeat(180);
const source = compileMetrics(read("../metricas.mjs"), [
  { id: "nexux" }, { id: "novo-projeto" }, { id: longId },
]);
const workerModule = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { metrics } = await import(workerModule);

const api = "https://portfolio.example/api/metricas";
const sameOrigin = { "content-type": "application/json", origin: "https://portfolio.example" };
const authenticatedOwner = {
  "oai-authenticated-user-id": "site_owner",
  "oai-authenticated-user-email": "owner@example.test",
};
let env;
let db;

beforeEach(() => {
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-31T02:59:59.000Z") });
  db = new DatabaseSync(":memory:");
  db.exec(read("../../drizzle/0000_metricas_diarias.sql"));
  env = {
    DB: {
      prepare(sql) {
        return {
          bind(...parameters) {
            const statement = db.prepare(sql);
            return {
              async run() {
                statement.run(...parameters);
                return { success: true };
              },
              async all() {
                return { success: true, results: statement.all(...parameters) };
              },
            };
          },
        };
      },
    },
  };
});

afterEach(() => {
  db.close();
  mock.timers.reset();
});

const send = (data, headers = sameOrigin, url = api) => metrics(new Request(url, {
  method: "POST",
  headers,
  body: typeof data === "string" ? data : JSON.stringify(data),
}), env);
const get = (headers = {}, bindings = env) => metrics(new Request(api, { headers }), bindings);
const rowCount = () => db.prepare("SELECT count(*) FROM metricas_diarias").get()["count(*)"];

test("counts approved events by Brasília date and accepts the complete catalog ID range", async () => {
  const data = [
    { event: "page_view", key: "inicio" },
    { event: "arrival", key: "ia" },
    { event: "nav_click", key: "obra-" + longId },
    { event: "section_view", key: "projetos" },
    { event: "project_open", key: "novo-projeto" },
    { event: "project_link", key: longId },
    { event: "preview_mode", key: "ascii" },
    { event: "performance", key: "lcp-medio" },
    { event: "search", key: "resultado" },
    { event: "contact_click", key: "email" },
  ];

  for (const result of await Promise.all(data.map(event => send(event)))) {
    assert.equal(result.status, 204);
    assert.equal(result.headers.get("Set-Cookie"), null);
  }
  assert.equal((await send({ event: "page_view" })).status, 204);
  assert.equal(rowCount(), data.length);
  assert.equal(db.prepare("SELECT count FROM metricas_diarias WHERE event = 'page_view'").get().count, 2);

  mock.timers.tick(1_000);
  assert.equal((await send({ event: "page_view", key: "caderno" })).status, 204);
  assert.deepEqual(
    db.prepare("SELECT DISTINCT day FROM metricas_diarias ORDER BY day").all().map(row => row.day),
    ["2026-12-30", "2026-12-31"],
  );
});

test("rejects free-form fields, cross-origin writes and oversized or malformed bodies", async () => {
  const good = { event: "page_view", key: "inicio" };
  assert.equal((await send({ ...good, email: "visitor@example.test" })).status, 400);
  assert.equal((await send({ event: "project_open", key: "mistyped-slug" })).status, 400);
  assert.equal((await send({ event: "search", key: "a pesquisa digitada" })).status, 400);
  assert.equal((await send({ event: "arrival", key: "https://example.test/" })).status, 400);
  assert.equal((await send({ event: "constructor", key: "name" })).status, 400);
  assert.equal((await send("{")).status, 400);
  assert.equal((await send(JSON.stringify(good) + " ".repeat(300))).status, 413);
  assert.equal((await send(good, { ...sameOrigin, "content-type": "text/plain" })).status, 415);
  assert.equal((await send(good, { ...sameOrigin, "sec-fetch-site": "same-site" })).status, 403);
  assert.equal((await send(good, { ...sameOrigin, origin: "https://different.example" })).status, 403);
  assert.equal((await send(good, { "content-type": "application/json" })).status, 403);
  assert.equal((await send(good, sameOrigin, api + "?q=termo")).status, 400);
  assert.equal(rowCount(), 0);
});

test("allows a suppressed Origin only with same-origin fetch metadata", async () => {
  const data = { event: "page_view", key: "inicio" };
  assert.equal((await send(data, { ...sameOrigin, origin: "null" })).status, 403);
  assert.equal((await send(data, {
    ...sameOrigin, origin: "null", "sec-fetch-site": "same-origin",
  })).status, 204);
  assert.equal(rowCount(), 1);
});

test("counts neither Do Not Track nor Global Privacy Control traffic", async () => {
  for (const signal of ["DNT", "Sec-GPC"]) {
    const result = await send({ event: "page_view", key: "inicio" }, { ...sameOrigin, [signal]: "1" });
    assert.equal(result.status, 204);
  }
  assert.equal(rowCount(), 0);
});

test("limits reads to the owner and returns exactly 30 Brazilian calendar dates", async () => {
  const insert = db.prepare(
    "INSERT INTO metricas_diarias (day, event, key, count) VALUES (?, 'page_view', 'inicio', 7)",
  );
  for (const day of ["2026-11-30", "2026-12-01", "2026-12-30", "2026-12-31"]) insert.run(day);

  assert.equal((await get(authenticatedOwner)).status, 405);

  env.METRICS_OWNER_EMAIL = authenticatedOwner["oai-authenticated-user-email"];
  assert.equal((await get()).status, 401);
  assert.equal((await get({ "oai-authenticated-user-email": env.METRICS_OWNER_EMAIL })).status, 401);
  assert.equal((await get({ "oai-authenticated-user-id": "other" })).status, 403);
  assert.equal((await get(authenticatedOwner)).status, 200);

  env.METRICS_OWNER_ID = authenticatedOwner["oai-authenticated-user-id"];
  assert.equal((await get({ ...authenticatedOwner, "oai-authenticated-user-id": "other" })).status, 403);
  const allowed = await get({ "oai-authenticated-user-id": env.METRICS_OWNER_ID });
  assert.equal(allowed.status, 200);
  assert.match(allowed.headers.get("Cache-Control"), /no-store/);
  assert.deepEqual(await allowed.json(), {
    startDay: "2026-12-01",
    endDay: "2026-12-30",
    rows: ["2026-12-01", "2026-12-30"].map(day => ({
      day, event: "page_view", key: "inicio", count: 7,
    })),
  });
});

test("reports an unavailable storage binding without exposing error details", async () => {
  const payload = { event: "page_view", key: "inicio" };
  env = {};
  assert.equal((await send(payload)).status, 503);
  env.DB = { prepare() { throw new Error("private storage detail"); } };
  const failed = await send(payload);
  assert.equal(failed.status, 503);
  assert.equal(await failed.text(), "");
  assert.equal(rowCount(), 0);
});
