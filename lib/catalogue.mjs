// Upstream catalogue handling: validation, bounded retries, cursor
// pagination. Pure and injectable (fetchFn/sleep) so tests never hit
// the network. The route in app/api/catalogue/route.ts is the only
// caller in production.

export const UPSTREAM = "https://api.montramarkets.xyz/api/composites";
export const PAGE_LIMIT = 100; // upstream rejects limit > 100 (verified live)
export const MAX_PAGES = 10; // hard cap: 1,000 baskets, then truncated=true
export const MAX_ATTEMPTS = 3; // 1 try + 2 retries, never more
export const ATTEMPT_TIMEOUT_MS = 8000;

const ADDR = /^0x[a-fA-F0-9]{40}$/;
const isAddr = (v) => typeof v === "string" && ADDR.test(v);
const str = (v, max) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
const num = (v) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const bool = (v) => v === true;

// Only Montra's own image host may reach next/image or the img proxy.
export function safeImageUrl(v) {
  if (typeof v !== "string") return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname === "api.montramarkets.xyz"
      ? v
      : null;
  } catch {
    return null;
  }
}

function validateLeg(l) {
  if (!l || typeof l !== "object" || !isAddr(l.address)) return null;
  const symbol = str(l.symbol, 32);
  if (!symbol) return null;
  const w = num(l.weightBps);
  return {
    address: l.address.toLowerCase(),
    symbol,
    weightBps: w != null && w >= 0 && w <= 10000 ? w : null,
    imageUrl: safeImageUrl(l.imageUrl),
  };
}

// Returns a clean composite, or null when the row cannot be trusted
// (bad address, no name/symbol). Optional fields degrade to null
// instead of dropping an otherwise real basket.
export function validateComposite(c) {
  if (!c || typeof c !== "object" || !isAddr(c.address)) return null;
  const name = str(c.name, 120);
  const symbol = str(c.symbol, 32);
  if (!name || !symbol) return null;
  const createdAt = num(c.createdAt);
  const holders = num(c.holders);
  return {
    address: c.address.toLowerCase(),
    name,
    symbol,
    nameShared: bool(c.nameShared),
    byMontra: bool(c.byMontra),
    creator: isAddr(c.creator) ? c.creator.toLowerCase() : null,
    // Reject absurd timestamps (seconds-vs-ms, far future) to unknown.
    createdAt:
      createdAt != null && createdAt > 0 && createdAt < Date.now() + 86400000
        ? createdAt
        : null,
    legs: (Array.isArray(c.legs) ? c.legs.slice(0, 50) : [])
      .map(validateLeg)
      .filter(Boolean),
    holders: holders != null && holders >= 0 ? Math.floor(holders) : null,
    heldUsd: num(c.heldUsd),
    valueUsd: num(c.value?.usd),
    change24hPct: num(c.value?.change24hPct),
    pool: bool(c.pool) || (c.pool != null && typeof c.pool === "object"),
    barred: bool(c.barred),
    imageUrl: safeImageUrl(c.imageUrl),
  };
}

export function validateTotals(t) {
  if (!t || typeof t !== "object") return null;
  const composites = num(t.composites);
  if (composites == null || composites < 0) return null;
  return {
    composites: Math.floor(composites),
    priced: num(t.priced),
    heldUsd: num(t.heldUsd),
    holders: num(t.holders),
  };
}

// One upstream page. Throws on a shape we cannot trust at all
// (not an object, composites not an array); individual bad rows
// are dropped and counted.
export function validatePage(json) {
  if (!json || typeof json !== "object" || !Array.isArray(json.composites)) {
    throw new Error("Montra API returned an unexpected shape");
  }
  const items = [];
  let dropped = 0;
  for (const raw of json.composites.slice(0, PAGE_LIMIT)) {
    const c = validateComposite(raw);
    if (c) items.push(c);
    else dropped++;
  }
  return {
    items,
    dropped,
    totals: validateTotals(json.totals),
    next: typeof json.next === "string" && json.next ? json.next : null,
  };
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Bounded retries: at most MAX_ATTEMPTS tries, only for network
// errors/timeouts and 429/5xx. Other 4xx fail immediately, since
// retrying a bad request cannot help. Backoff is capped and short
// so a catalogue load stays well inside the client's 25s timeout.
export async function fetchWithRetry(url, opts = {}) {
  const fetchFn = opts.fetchFn || fetch;
  const sleep = opts.sleep || defaultSleep;
  const maxAttempts = Math.min(opts.maxAttempts || MAX_ATTEMPTS, MAX_ATTEMPTS);
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchFn(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(opts.timeoutMs || ATTEMPT_TIMEOUT_MS),
        cache: "no-store",
      });
      if (res.ok) return res;
      const err = new Error("Montra API " + res.status);
      err.status = res.status;
      if (res.status !== 429 && res.status < 500) throw err;
      lastErr = err;
    } catch (e) {
      if (e && typeof e.status === "number" && e.status !== 429 && e.status < 500) {
        throw e;
      }
      lastErr = e;
    }
    if (attempt < maxAttempts) await sleep(250 * 3 ** (attempt - 1));
  }
  throw lastErr || new Error("Montra API unreachable");
}

// Follow the upstream cursor (limit=100&page via ?cursor=<next>)
// until it ends, repeats, or MAX_PAGES is hit. truncated=true
// whenever we know baskets were left behind, so the UI can say so
// instead of silently showing a partial catalogue as complete.
export async function fetchCatalogue(opts = {}) {
  const maxPages = Math.min(opts.maxPages || MAX_PAGES, MAX_PAGES);
  const seenCursors = new Set();
  const byAddress = new Map();
  let cursor = null;
  let totals = null;
  let dropped = 0;
  let pages = 0;
  let truncated = false;

  for (;;) {
    const url =
      UPSTREAM +
      "?show=all&sort=held&limit=" +
      PAGE_LIMIT +
      (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
    const res = await fetchWithRetry(url, opts);
    let json;
    try {
      json = await res.json();
    } catch {
      throw new Error("Montra API returned invalid JSON");
    }
    const page = validatePage(json);
    pages++;
    dropped += page.dropped;
    if (page.totals) totals = page.totals;
    for (const c of page.items) {
      if (!byAddress.has(c.address)) byAddress.set(c.address, c);
    }
    if (!page.next) break;
    if (seenCursors.has(page.next) || page.items.length === 0) {
      truncated = true; // cursor loop / no progress: stop, say so
      break;
    }
    if (pages >= maxPages) {
      truncated = true;
      break;
    }
    seenCursors.add(page.next);
    cursor = page.next;
  }

  const composites = [...byAddress.values()];
  const total = totals ? totals.composites : composites.length;
  if (total > composites.length) truncated = true;
  return { composites, totals, total, truncated, pages, dropped };
}
