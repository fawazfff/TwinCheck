import { NextResponse } from "next/server";
import { createPublicClient, http } from "viem";

export const dynamic = "force-dynamic";

// Cheap health check: one limit=1 upstream probe (no retries, 5s cap)
// plus the Elysium chain id. 200 only when both answer correctly;
// 503 with per-check detail otherwise, so a monitor can tell a Montra
// outage from an RPC outage. The catalogue itself falls back to a
// snapshot, so 503 here means "degraded", not "site down".
const client = createPublicClient({
  transport: http("https://rpc.elysium.kinetiq.xyz", { timeout: 5000, retryCount: 0 }),
});

export async function GET() {
  const started = Date.now();
  const [upstream, chainId] = await Promise.all([
    fetch("https://api.montramarkets.xyz/api/composites?show=all&sort=held&limit=1", {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) return { ok: false, status: r.status };
        const j: any = await r.json().catch(() => null);
        const shapeOk = !!j && Array.isArray(j.composites);
        return {
          ok: shapeOk,
          status: r.status,
          total: typeof j?.totals?.composites === "number" ? j.totals.composites : null,
        };
      })
      .catch(() => ({ ok: false, status: null as number | null })),
    client.getChainId().catch(() => null),
  ]);
  const chainOk = chainId === 99901;
  const ok = upstream.ok && chainOk;
  return NextResponse.json(
    {
      ok,
      service: "twincheck",
      upstream: { ok: upstream.ok, status: upstream.status, total: (upstream as any).total ?? null },
      chain: { ok: chainOk, chainId, expected: 99901 },
      snapshotFallback: true,
      checkedAt: new Date().toISOString(),
      ms: Date.now() - started,
    },
    {
      status: ok ? 200 : 503,
      headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=60" },
    }
  );
}
