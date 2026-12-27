import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get("u") || "";
  let target: URL;
  try { target = new URL(u); } catch { return NextResponse.json({ error: "bad url" }, { status: 400 }); }
  if (target.protocol !== "https:" || target.hostname !== "api.montramarkets.xyz") {
    return NextResponse.json({ error: "only Montra catalogue images" }, { status: 400 });
  }
  try {
    const r = await fetch(target, { signal: AbortSignal.timeout(8000) });
    if (!r.ok || !r.body) return NextResponse.json({ error: "upstream " + r.status }, { status: 502 });
    return new NextResponse(r.body, { headers: { "content-type": r.headers.get("content-type") || "image/png", "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable", "cdn-cache-control": "public, s-maxage=31536000, immutable" } });
  } catch { return NextResponse.json({ error: "fetch failed" }, { status: 502 }); }
}
