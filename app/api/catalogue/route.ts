import { NextResponse } from "next/server";
import { createPublicClient, http, parseAbi, type Address } from "viem";
// @ts-ignore plain mjs helpers, tested in tests/catalogue.test.mjs
import { fetchCatalogue } from "../../../lib/catalogue.mjs";
import snapshot from "../../../lib/snapshot.json";

export const dynamic = "force-dynamic";
const FACTORY = "0x8263e6da770ee872c48a57e934fc633f519205ab" as Address;
// Canonical Multicall3 deployment, verified live on Elysium (chain 99901):
// one call reads all baskets. The old path fired 120 separate RPC calls
// in bursts, which the public RPC rate-limited from Vercel, so almost every
// card showed "Could not check" for the factory check.
const MULTICALL3 = "0xcA11bde05977b3631167028862bE2a173976CA11" as Address;
const client = createPublicClient({ transport: http("https://rpc.elysium.kinetiq.xyz", { timeout: 8000, retryCount: 1 }) });
const compAbi = parseAbi(["function claimMask() view returns (uint256)"]);
const facAbi = parseAbi(["function isComposite(address) view returns (bool)"]);

type ReadResult = { status: "success"; result: unknown } | { status: "failure" };

// Last good live response on this instance. If Montra is down, serving
// slightly old data with a clear stale flag beats a blank error page;
// the bundled snapshot covers cold starts.
let lastGood: { body: any; at: string } | null = null;

async function readAll(list: any[]): Promise<{ masks: ReadResult[]; facs: ReadResult[] }> {
  try {
    const [masks, facs] = await Promise.all([
      client.multicall({
        multicallAddress: MULTICALL3,
        contracts: list.map((c: any) => ({ address: c.address as Address, abi: compAbi, functionName: "claimMask" as const })),
      }),
      client.multicall({
        multicallAddress: MULTICALL3,
        contracts: list.map((c: any) => ({ address: FACTORY, abi: facAbi, functionName: "isComposite" as const, args: [c.address as Address] })),
      }),
    ]);
    return {
      masks: masks.map((r) => (r.status === "success" ? { status: "success", result: r.result } : { status: "failure" })),
      facs: facs.map((r) => (r.status === "success" ? { status: "success", result: r.result } : { status: "failure" })),
    };
  } catch {
    // Fallback if Multicall3 ever disappears: small sequential chunks
    // instead of one big burst the RPC will rate-limit.
    const masks: ReadResult[] = [], facs: ReadResult[] = [];
    for (let i = 0; i < list.length; i += 4) {
      const chunk = list.slice(i, i + 4);
      const [m, f] = await Promise.all([
        Promise.allSettled(chunk.map((c: any) => client.readContract({ address: c.address, abi: compAbi, functionName: "claimMask" }))),
        Promise.allSettled(chunk.map((c: any) => client.readContract({ address: FACTORY, abi: facAbi, functionName: "isComposite", args: [c.address] }))),
      ]);
      masks.push(...m.map((r) => (r.status === "fulfilled" ? { status: "success" as const, result: r.value } : { status: "failure" as const })));
      facs.push(...f.map((r) => (r.status === "fulfilled" ? { status: "success" as const, result: r.value } : { status: "failure" as const })));
    }
    return { masks, facs };
  }
}

function staleResponse(source: "last-good" | "snapshot", at: string, body: any) {
  return NextResponse.json(
    { ...body, stale: true, source, snapshotAt: at },
    // Short cache only: retry live soon, do not pin stale data at the CDN.
    { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=120" } }
  );
}

export async function GET() {
  try {
    // Validated, cursor-paginated (limit=100, max 10 pages), bounded
    // retries (3 attempts, 429/5xx/network only). See lib/catalogue.mjs.
    const [cat, chainId] = await Promise.all([
      fetchCatalogue(),
      client.getChainId().catch(() => null),
    ]);
    if (!cat.composites.length) throw new Error("Montra API returned no baskets");
    let masks: ReadResult[] = [], facs: ReadResult[] = [];
    if (chainId === 99901) {
      ({ masks, facs } = await readAll(cat.composites));
    }
    const enriched = cat.composites.map((c: any, i: number) => ({
      ...c,
      claimMask: masks[i]?.status === "success" ? String(masks[i].result) : null,
      factoryVerified: facs[i]?.status === "success" ? Boolean(facs[i].result) : null,
      onchainAssets: null,
    }));
    const body = {
      composites: enriched,
      totals: cat.totals,
      total: cat.total,
      truncated: cat.truncated,
      pages: cat.pages,
      dropped: cat.dropped,
      stale: false,
      source: "live",
      chainId,
      checkedAt: new Date().toISOString(),
    };
    lastGood = { body, at: body.checkedAt };
    return NextResponse.json(body, {
      // Short CDN cache so a burst of visitors does not re-hit Montra + RPC
      // on every page load; data is at most a minute old.
      headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (e: any) {
    if (lastGood) return staleResponse("last-good", lastGood.at, lastGood.body);
    const s: any = snapshot;
    if (Array.isArray(s.composites) && s.composites.length) {
      return staleResponse("snapshot", s.snapshotAt, {
        composites: s.composites,
        totals: s.totals || null,
        total: typeof s.total === "number" ? s.total : s.composites.length,
        truncated: false,
        chainId: 99901,
        checkedAt: s.snapshotAt,
      });
    }
    return NextResponse.json(
      { error: "Could not load the live catalogue. " + (e?.message || "") },
      { status: 502 }
    );
  }
}
