import { NextResponse } from "next/server";
import { createPublicClient, http, parseAbi, type Address } from "viem";
export const dynamic = "force-dynamic";
const FACTORY = "0x8263e6da770ee872c48a57e934fc633f519205ab" as Address;
const client = createPublicClient({ transport: http("https://rpc.elysium.kinetiq.xyz", { timeout: 8000, retryCount: 0 }) });
const compAbi = parseAbi(["function claimMask() view returns (uint256)", "function assets() view returns (address[])"]);
const facAbi = parseAbi(["function isComposite(address) view returns (bool)"]);
export async function GET() {
  try {
    const [catRes, chainId] = await Promise.all([
      fetch("https://api.montramarkets.xyz/api/composites?show=all&sort=held&limit=100", { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10000), cache: "no-store" }),
      client.getChainId().catch(() => null)
    ]);
    if (!catRes.ok) throw new Error("Montra API " + catRes.status);
    const json = await catRes.json();
    const list = json.composites || [];
    const masks: any[] = [], facs: any[] = [];
    if (chainId === 99901) {
      for (let i = 0; i < list.length; i += 8) {
        const chunk = list.slice(i, i + 8);
        const [m, f] = await Promise.all([
          Promise.allSettled(chunk.map((c: any) => client.readContract({ address: c.address, abi: compAbi, functionName: "claimMask" }))),
          Promise.allSettled(chunk.map((c: any) => client.readContract({ address: FACTORY, abi: facAbi, functionName: "isComposite", args: [c.address] })))
        ]);
        masks.push(...m.map(r => r.status === "fulfilled" ? { status: "success", result: r.value } : { status: "failure" }));
        facs.push(...f.map(r => r.status === "fulfilled" ? { status: "success", result: r.value } : { status: "failure" }));
      }
    }
    const enriched = list.map((c: any, i: number) => {
      const claimMask = masks[i]?.status === "success" ? masks[i].result.toString() : null;
      const factoryVerified = facs[i]?.status === "success" ? facs[i].result : null;
      return { address: c.address, name: c.name, symbol: c.symbol, nameShared: !!c.nameShared, byMontra: !!c.byMontra, creator: c.creator, createdAt: c.createdAt, legs: (c.legs || []).map((l: any) => ({ address: l.address, symbol: l.symbol, weightBps: l.weightBps, imageUrl: l.imageUrl || null })), holders: c.holders, heldUsd: c.heldUsd, valueUsd: c.value?.usd ?? null, change24hPct: c.value?.change24hPct ?? null, pool: !!c.pool, barred: !!c.barred, imageUrl: c.imageUrl || null, claimMask, factoryVerified, onchainAssets: null };
    });
    return NextResponse.json({ composites: enriched, totals: json.totals || null, chainId, checkedAt: new Date().toISOString() });
  } catch (e: any) {
    return NextResponse.json({ error: "Could not load the live catalogue. " + (e?.message || "") }, { status: 502 });
  }
}
