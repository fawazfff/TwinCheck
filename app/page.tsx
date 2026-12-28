"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
// @ts-ignore plain mjs helpers, tested in tests/
import { groupTwins, verdict, fingerprint, searchGroups, diffSummary, extractAddress } from "../lib/twincheck.mjs";

type Leg = { address: string; symbol: string; weightBps: number | null; imageUrl: string | null };
type Comp = { address: string; name: string; symbol: string; nameShared: boolean; byMontra: boolean; creator: string | null; createdAt: number | null; legs: Leg[]; holders: number | null; heldUsd: number | null; valueUsd: number | null; change24hPct: number | null; pool: boolean; barred: boolean; imageUrl: string | null; claimMask: string | null; factoryVerified: boolean | null; onchainAssets: string[] | null };

const short = (a: string) => a ? a.slice(0, 6) + "..." + a.slice(-4) : "?";
const money = (n: number | null) => n == null ? "not priced" : "$" + n.toLocaleString(undefined, { maximumFractionDigits: n < 100 ? 2 : 0 });
const date = (t: number | null) => t ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "unknown";
const initials = (n: string) => n.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?";
// Only Montra's image host is allowed in next.config; anything else would
// make next/image throw, so fall back to initials instead.
const safeImage = (u: string | null) => {
  if (!u) return null;
  try { const url = new URL(u); return url.protocol === "https:" && url.hostname === "api.montramarkets.xyz" ? u : null; }
  catch { return null; }
};
const compImage = (c: Comp) => safeImage(c.imageUrl) || safeImage(c.legs.find(l => safeImage(l.imageUrl))?.imageUrl || null);
function CompIcon({ c, size = 44, eager = false }: { c: Comp; size?: number; eager?: boolean }) {
  const [bad, setBad] = useState(false);
  const src = compImage(c);
  if (src && !bad) return <Image className="compicon" src={src} alt={c.name + " logo"} width={size} height={size} sizes={size + "px"} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={() => setBad(true)} />;
  return <span className="compicon fallback" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-label={c.name + " initials"}>{initials(c.name)}</span>;
}
function LegChip({ leg }: { leg: Leg }) {
  const [bad, setBad] = useState(false);
  const src = safeImage(leg.imageUrl);
  return (
    <span className="legchip">
      {src && !bad && <Image src={src} alt="" width={16} height={16} sizes="16px" loading="lazy" onError={() => setBad(true)} />}
      {leg.symbol}{leg.weightBps != null ? " " + (leg.weightBps > 0 && leg.weightBps < 50 ? "<1" : Math.round(leg.weightBps / 100)) + "%" : ""}
    </span>
  );
}

function HomeInner() {
  const searchParams = useSearchParams();
  const [list, setList] = useState<Comp[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [staleAt, setStaleAt] = useState("");
  const [truncated, setTruncated] = useState(false);
  const [q, setQ] = useState(() => searchParams.get("q") || "");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState("");
  const [showAll, setShowAll] = useState(false);
  const qt = q.trim();
  const pastedAddr = extractAddress(qt) as string | null;

  useEffect(() => {
    fetch("/api/catalogue", { signal: AbortSignal.timeout(25000) }).then(r => r.json()).then(d => {
      if (d.error) setErr(d.error); else { setList(d.composites || []); setTotal(typeof d.total === "number" ? d.total : null); setTruncated(!!d.truncated); if (d.stale) setStaleAt(d.snapshotAt || d.checkedAt || ""); }
    }).catch(() => setErr("Could not load the live catalogue. Check your connection and refresh.")).finally(() => setLoading(false));
  }, []);

  const groups = useMemo(() => groupTwins(list), [list]);
  const twins = groups.filter((g: any) => g.items.length > 1);
  const shown = useMemo(() => {
    const r = searchGroups(groups, qt, list);
    return qt ? r : (showAll ? groups : r);
  }, [groups, qt, list, showAll]);

  function copy(text: string, label: string) {
    const done = () => { setCopied(label); setTimeout(() => setCopied(""), 2000); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text: string, done: () => void) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { if (document.execCommand("copy")) done(); } catch {}
    ta.remove();
  }
  function syncUrl(name: string) { history.replaceState(null, "", name ? "/?q=" + encodeURIComponent(name) : "/"); }
  function goResults() { setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }
  function runSearch(name: string) { setQ(name); syncUrl(name); goResults(); }
  const hanging = list.filter(c => safeImage(c.imageUrl)).slice(0, 7);
  function share(name: string) {
    copy(location.origin + "/?q=" + encodeURIComponent(name), "share-" + name);
  }

  return (
    <main>
      <header className="top"><nav className="pillnav">
        <Link className="brand" href="/">{/* eslint-disable-next-line @next/next/no-img-element */}<img className="logoimg" src="/logo.svg" alt="TwinCheck logo" width={36} height={36} />TwinCheck</Link>
        <span className="navlinks"><a href="#check">Check</a><a href="#twins">Twins</a><Link href="/how-it-works">How it works</Link></span>
        <a className="cta" href="#check">Check a basket ›</a>
      </nav></header>

      <section className="hero" id="check">
        <div className="hang">
          {hanging.map((c, i) => (
            <button key={c.address} className={"tile tilebtn t" + (i + 1)} onClick={() => runSearch(c.name)} title={"Check " + c.name} aria-label={"Check " + c.name}>
              <CompIcon c={c} size={56} eager />
            </button>
          ))}
        </div>
        <p className="badge"><b>Live</b><i /> Montra Composites on Elysium</p>
        <h1>Same Name.<br /><span>Different Basket.</span></h1>
        <p className="lede">Anyone can make a Composite and call it anything. So two baskets can both say <b>Elon</b> and hold completely different tokens. Paste a name, a symbol, a link or an address. TwinCheck shows every twin and which one Montra itself made.</p>
        <form className="search" onSubmit={e => { e.preventDefault(); syncUrl(qt); goResults(); }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Try Elon, Megacap, or paste a Composite link" aria-label="Search by name, symbol, link or address" enterKeyHint="search" autoComplete="off" />
          {q && <button type="button" className="clearx" onClick={() => { setQ(""); syncUrl(""); }} aria-label="Clear search">×</button>}
          <button type="submit" className="checkbtn">Check</button>
        </form>
        <p className="searchhint">Type a name and press Enter, or tap an example. The clear × inside the box wipes it.</p>
        <div className="quick">
          {["Elon", "Megacap", "Compute", "Bedrock", "Dowser"].map(n => <button key={n} onClick={() => runSearch(n)}>{n}</button>)}
        </div>
        {!loading && !err && <p className="stats">{list.length} live Composites checked{total != null && total > list.length ? " of " + total + " (catalogue page limit)" : ""}. {twins.length} names are shared by more than one basket. No wallet needed, nothing to buy here.</p>}
        {staleAt && !loading && !err && <p className="error">The live Montra catalogue is unreachable right now, so this is the last checked copy from {new Date(staleAt).toLocaleString("en-GB")}. Names and recipes do not change, but held amounts may be out of date. Refresh to retry live.</p>}
        {truncated && !loading && !err && <p className="error">Showing {list.length}{total != null ? " of " + total : ""} baskets. The catalogue is larger than one check can load, so a twin could be missing. Paste the full address to be sure.</p>}
        {loading && <p className="stats">Checking the live catalogue and verifying each basket onchain...</p>}
        {err && <p className="error">{err} <button className="retrybtn" onClick={() => location.reload()}>Retry</button></p>}
        {!loading && !err && twins.length > 0 && (
          <div className="examples">
            <p className="exampleslabel">Examples. Twins found live: {twins.length} shared names. Tap any one to run the check.</p>
            <div className="wallets">{twins.map((g:any)=>(<button className="wallet" key={g.key} onClick={()=>runSearch(g.name)}><span className="wtop"><CompIcon c={g.items[0]} size={40} /><i className="wdot2">↗</i></span><b>{g.name}</b><small>{g.items.length} baskets, one name. Tap to check.</small></button>))}</div>
          </div>
        )}
      </section>

      {!qt && !loading && !err && (
        <div className="sectionhead" id="twins">
          <h2>{showAll ? "Every basket" : "Names with twins"}</h2>
          <button className="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? "Show only twins" : "Show every basket"}</button>
        </div>
      )}
      <div id="results" aria-live="polite" />
      {qt && !loading && !err && shown.length === 0 && (
        <div className="empty">
          <p>{pastedAddr
            ? "That address is not in the live catalogue. It may not be a Montra Composite, or it was removed. Do not buy it by name alone."
            : "No basket matches that. Check the spelling, or paste the full address from the link someone sent you."}</p>
          <div className="quick">{twins.slice(0,5).map((g:any)=><button key={g.key} onClick={()=>runSearch(g.name)}>Try {g.name}</button>)}</div>
        </div>
      )}

      {shown.map((g: any) => {
        const v = verdict(g.items);
        return (
          <section className="group" key={g.key}>
            <div className="grouphead">
              <h2 className="grouptitle"><CompIcon c={g.items[0]} size={42} />{g.name} {g.items.length > 1 ? <span className="twinbadge">{g.items.length} baskets, one name</span> : <span className="twinbadge ok">Only one, no twin</span>}</h2>
              <button className="ghost" onClick={() => share(g.name)}>{copied === "share-" + g.name ? "Link copied" : "Copy check link"}</button>
            </div>
            {v && <div className="verdict"><p><b>Verdict: {v.label}.</b> {v.why}</p>{diffSummary(g.items) && <p className="diffline"><b>What differs inside:</b> {diffSummary(g.items)}</p>}<Link href="/how-it-works">What do these stamps mean?</Link></div>}
            <div className="cards">
              {g.items.map((c: Comp) => {
                const isPick = v && v.address === c.address;
                const isPasted = pastedAddr != null && c.address.toLowerCase() === pastedAddr;
                return (
                  <article className={"card" + (isPick ? " pick" : "") + (isPasted ? " pasted" : "")} key={c.address}>
                    {isPick && <span className="stamp">{v.label}</span>}
                    {!isPick && g.items.length > 1 && <span className="stamp dim">Same name only</span>}
                    {isPasted && <span className="pastedbadge">The one you pasted</span>}
                    <h3 className="cardtitle"><CompIcon c={c} size={40} /><span className="cardname">{c.name} <small>{c.symbol}</small></span></h3>
                    <button className="addr" onClick={() => copy(c.address, c.address)} title="Copy address">{short(c.address)} {copied === c.address ? "copied" : "copy"}</button>
                    <dl>
                      <div><dt>Made by</dt><dd>{c.byMontra ? "Montra itself" : short(c.creator || "")}</dd></div>
                      <div><dt>Created</dt><dd>{date(c.createdAt)}</dd></div>
                      <div><dt>Held inside</dt><dd>{money(c.heldUsd)}</dd></div>
                      <div><dt>Holders</dt><dd>{c.holders ?? "unknown"}</dd></div>
                      <div><dt>One share</dt><dd>{money(c.valueUsd)}</dd></div>
                      <div><dt>Pool to buy</dt><dd>{c.pool ? "Yes" : "No pool yet"}</dd></div>
                      <div><dt>Factory check</dt><dd>{c.factoryVerified === true ? "Verified onchain" : c.factoryVerified === false ? "Not from the factory" : "Could not check"}</dd></div>
                      <div><dt>Recipe print</dt><dd className="mono">{fingerprint(c)}</dd></div>
                    </dl>
                    <p className="inside">Inside: {c.legs.length ? c.legs.map(l => <LegChip leg={l} key={l.address} />) : "unknown"}</p>
                    {c.barred && <p className="warn">Montra flags this basket as barred. Do not buy it.</p>}
                    <a className="open" href={"https://composites.montramarkets.xyz/c/" + c.address} target="_blank" rel="noreferrer">Open on Montra</a>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="how">
        <h2>How the check works</h2>
        <p className="howlede">A name proves nothing, because anyone can pick any name. TwinCheck groups every basket with the same name, shows who made each one and what is inside, then stamps the real one.</p>
        <Link className="howbtn" href="/how-it-works">Read how it works ›</Link>
      </section>
      <footer>{/* eslint-disable-next-line @next/next/no-img-element */}<img className="logoimg small" src="/logo.svg" alt="TwinCheck logo" width={26} height={26} /> TwinCheck. Same name. Different basket. <Link href="/how-it-works">How it works</Link></footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<main><section className="hero"><h1>Same Name.<br /><span>Different Basket.</span></h1><p className="stats">Checking the live catalogue and verifying each basket onchain...</p></section></main>}>
      <HomeInner />
    </Suspense>
  );
}
