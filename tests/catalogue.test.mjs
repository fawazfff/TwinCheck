import test from "node:test";
import assert from "node:assert/strict";
import {
  validateComposite,
  validatePage,
  fetchWithRetry,
  fetchCatalogue,
  MAX_ATTEMPTS,
} from "../lib/catalogue.mjs";

const addr = (ch) => "0x" + ch.repeat(40);
const row = (ch, extra = {}) => ({
  address: addr(ch),
  name: "Elon",
  symbol: "ELON",
  byMontra: true,
  creator: addr("c"),
  createdAt: 1700000000000,
  legs: [{ address: addr("1"), symbol: "AAA", weightBps: 5000, imageUrl: "https://evil.example/x.png" }],
  holders: 3.9,
  heldUsd: 10,
  value: { usd: 2, change24hPct: -1 },
  pool: { poolId: "0xabc" },
  barred: false,
  imageUrl: "https://api.montramarkets.xyz/metadata/x/image",
  ...extra,
});
const noSleep = async () => {};
const res = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

test("validation drops untrusted rows, cleans optional fields", () => {
  assert.equal(validateComposite(null), null);
  assert.equal(validateComposite(row("a", { address: "nope" })), null);
  assert.equal(validateComposite(row("a", { name: "  " })), null);
  const c = validateComposite(row("A", { creator: "bad", createdAt: 99999999999999, heldUsd: NaN }));
  assert.equal(c.address, addr("a"));
  assert.equal(c.creator, null);
  assert.equal(c.createdAt, null);
  assert.equal(c.heldUsd, null);
  assert.equal(c.holders, 3);
  assert.equal(c.pool, true);
  assert.equal(c.legs[0].imageUrl, null); // non-Montra host stripped
  assert.match(c.imageUrl, /api\.montramarkets\.xyz/);
  const badWeight = validateComposite(row("b", { legs: [{ address: addr("2"), symbol: "BBB", weightBps: 99999 }] }));
  assert.equal(badWeight.legs[0].weightBps, null);
});

test("validatePage rejects wrong shape, counts dropped rows", () => {
  assert.throws(() => validatePage({ composites: "x" }), /unexpected shape/);
  assert.throws(() => validatePage(null), /unexpected shape/);
  const p = validatePage({ composites: [row("a"), { bad: 1 }], next: "cur", totals: { composites: 60 } });
  assert.equal(p.items.length, 1);
  assert.equal(p.dropped, 1);
  assert.equal(p.next, "cur");
  assert.equal(p.totals.composites, 60);
});

test("retries are bounded and only for 429/5xx/network", async () => {
  let calls = 0;
  const flaky = async () => (++calls < 3 ? res(503, {}) : res(200, { ok: 1 }));
  assert.equal((await fetchWithRetry("https://x", { fetchFn: flaky, sleep: noSleep })).status, 200);
  assert.equal(calls, 3);

  calls = 0;
  const always500 = async () => (calls++, res(500, {}));
  await assert.rejects(fetchWithRetry("https://x", { fetchFn: always500, sleep: noSleep }), /500/);
  assert.equal(calls, MAX_ATTEMPTS);

  calls = 0;
  const bad400 = async () => (calls++, res(400, {}));
  await assert.rejects(fetchWithRetry("https://x", { fetchFn: bad400, sleep: noSleep }), /400/);
  assert.equal(calls, 1); // no retry on other 4xx

  calls = 0;
  const netFail = async () => (calls++, Promise.reject(new Error("down")));
  await assert.rejects(fetchWithRetry("https://x", { fetchFn: netFail, sleep: noSleep }), /down/);
  assert.equal(calls, MAX_ATTEMPTS);
});

test("pagination follows cursor, dedupes, reports total", async () => {
  const urls = [];
  const pages = [
    { composites: [row("a"), row("b")], next: "cur2", totals: { composites: 3 } },
    { composites: [row("b"), row("d")], next: null, totals: { composites: 3 } },
  ];
  const fetchFn = async (url) => (urls.push(url), res(200, pages[urls.length - 1]));
  const out = await fetchCatalogue({ fetchFn, sleep: noSleep });
  assert.equal(out.composites.length, 3);
  assert.equal(out.pages, 2);
  assert.equal(out.total, 3);
  assert.equal(out.truncated, false);
  assert.match(urls[0], /limit=100/);
  assert.match(urls[1], /cursor=cur2/);
});

test("pagination caps pages and flags truncation", async () => {
  let n = 0;
  const fetchFn = async () =>
    res(200, { composites: [row(String(n % 10))], next: "cur" + ++n, totals: { composites: 9999 } });
  const out = await fetchCatalogue({ fetchFn, sleep: noSleep, maxPages: 3 });
  assert.equal(out.pages, 3);
  assert.equal(out.truncated, true);
});

test("repeated cursor stops instead of looping forever", async () => {
  const fetchFn = async () =>
    res(200, { composites: [row("a")], next: "same", totals: { composites: 5 } });
  const out = await fetchCatalogue({ fetchFn, sleep: noSleep });
  assert.equal(out.pages, 2);
  assert.equal(out.truncated, true);
});

test("total larger than fetched flags truncation even without cursor", async () => {
  const fetchFn = async () =>
    res(200, { composites: [row("a")], next: null, totals: { composites: 60 } });
  const out = await fetchCatalogue({ fetchFn, sleep: noSleep });
  assert.equal(out.truncated, true);
  assert.equal(out.total, 60);
});
