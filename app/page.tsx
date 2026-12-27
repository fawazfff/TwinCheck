"use client";
import { useEffect, useMemo, useState } from "react";
// @ts-ignore plain mjs helpers, tested in tests/
import { groupTwins, verdict, fingerprint, searchGroups } from "../lib/twincheck.mjs";

type Leg = { address: string; symbol: string; weightBps: number; imageUrl: string | null };
type Comp = { address: string; name: string; symbol: string; nameShared: boolean; byMontra: boolean; creator: string; createdAt: number; legs: Leg[]; holders: number | null; heldUsd: number | null; valueUsd: number | null; change24hPct: number | null; pool: boolean; barred: boolean; imageUrl: string | null; claimMask: string | null; factoryVerified: boolean | null; onchainAssets: string[] | null };

const short = (a: string) => a ? a.slice(0, 6) + "..." + a.slice(-4) : "?";
const money = (n: number | null) => n == null ? "not priced" : "$" + n.toLocaleString(undefined, { maximumFractionDigits: n < 100 ? 2 : 0 });
const date = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function Home() {
  const [list, setList] = useState<Comp[]>([]);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("q")) setQ(params.get("q") || "");
    fetch("/api/catalogue").then(r => r.json()).then(d => {
      if (d.error) setErr(d.error); else setList(d.composites || []);
    }).catch(() => setErr("Could not load the live catalogue. Check your connection and refresh.")).finally(() => setLoading(false));
  }, []);

  const groups = useMemo(() => groupTwins(list), [list]);
  const twins = groups.filter((g: any) => g.items.length > 1);
  const shown = useMemo(() => {
    const r = searchGroups(groups, q, list);
    return q ? r : (showAll ? groups : r);
  }, [groups, q, list, showAll]);

  function copy(text: string, label: string) {
    navigator.clipboard?.writeText(text).then(() => { setCopied(label); setTimeout(() => setCopied(""), 2000); });
  }
  function share(name: string) {
    copy(location.origin + "/?q=" + encodeURIComponent(name), "share-" + name);
  }

  return (
    <main>
      <header className="top"><nav className="pillnav">
        <a className="brand" href="/"><span className="logo">◐</span>TwinCheck</a>
        <span className="navlinks"><a href="#check">Check</a><a href="#twins">Twins</a><a href="#how">How it works</a></span>
        <a className="cta" href="#check">Check a basket ›</a>
      </nav></header>

      <section className="hero" id="check">
        <div className="hang" aria-hidden="true">
          <span className="tile t1">◐</span><span className="tile t2">✦</span><span className="tile t3">⬢</span><span className="tile t4">↗</span><span className="tile t5">＋</span><span className="tile t6">◉</span><span className="tile t7">❧</span>
        </div>
        <p className="badge"><b>Live</b><i /> Montra Composites on Elysium</p>
        <h1>Same Name.<br /><span>Different Basket.</span></h1>
        <p className="lede">Anyone can make a Composite and call it anything. So two baskets can both say <b>Elon</b> and hold completely different tokens. Paste a name, a symbol, a link or an address. TwinCheck shows every twin and which one Montra itself made.</p>
        <div className="search">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Try Elon, Megacap, or paste a Composite link" aria-label="Search by name, symbol, link or address" />
          {q && <button onClick={() => setQ("")}>Clear</button>}
        </div>
        <div className="quick">
          {["Elon", "Megacap", "Compute", "Bedrock"].map(n => <button key={n} onClick={() => setQ(n)}>{n}</button>)}
        </div>
        {!loading && !err && <p className="stats">{list.length} live Composites checked. {twins.length} names are shared by more than one basket. No wallet needed, nothing to buy here.</p>}
        {loading && <p className="stats">Checking the live catalogue and verifying each basket onchain...</p>}
        {err && <p className="error">{err} <button onClick={() => location.reload()}>Retry</button></p>}
        {!loading && !err && <div className="wallets">{twins.slice(0,4).map((g:any,i:number)=>(<button className="wallet" key={g.key} onClick={()=>setQ(g.name)}><span className="wtop"><i className={"dot d"+i}/><i className="wdot2">↗</i></span><b>{g.name}</b><small>{g.items.length} baskets, one name</small></button>))}</div>}
      </section>

      {!q && !loading && !err && (
        <div className="sectionhead" id="twins">
          <h2>{showAll ? "Every basket" : "Names with twins"}</h2>
          <button className="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? "Show only twins" : "Show every basket"}</button>
        </div>
      )}
      {q && !loading && shown.length === 0 && <p className="empty">No basket matches that. Check the spelling, or paste the full address from the link someone sent you.</p>}

      {shown.map((g: any) => {
        const v = verdict(g.items);
        return (
          <section className="group" key={g.key}>
            <div className="grouphead">
              <h2>{g.name} {g.items.length > 1 && <span className="twinbadge">{g.items.length} baskets, one name</span>}</h2>
              <button className="ghost" onClick={() => share(g.name)}>{copied === "share-" + g.name ? "Link copied" : "Copy check link"}</button>
            </div>
            {v && <p className="verdict"><b>{v.label}:</b> {v.why}</p>}
            <div className="cards">
              {g.items.map((c: Comp) => {
                const isPick = v && v.address === c.address;
                return (
                  <article className={"card" + (isPick ? " pick" : "")} key={c.address}>
                    {isPick && <span className="stamp">{v.label}</span>}
                    {!isPick && g.items.length > 1 && <span className="stamp dim">Same name only</span>}
                    <h3>{c.name} <span>{c.symbol}</span></h3>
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
                    <p className="inside">Inside: {c.legs.map(l => l.symbol + " " + Math.round((l.weightBps || 0) / 100) + "%").join(", ") || "unknown"}</p>
                    {c.barred && <p className="warn">Montra flags this basket as barred. Do not buy it.</p>}
                    <a className="open" href={"https://composites.montramarkets.xyz/c/" + c.address} target="_blank" rel="noreferrer">Open on Montra</a>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="how" id="how">
        <h2>How the check works</h2>
        <ol>
          <li><b>Name proves nothing.</b> The factory lets anyone pick any name, so we group every basket that shares one.</li>
          <li><b>Recipe cannot change.</b> Each basket holds a fixed mix forever. The recipe print is built from its tokens, weights and claim mask, so twins never match.</li>
          <li><b>Montra marks its own.</b> If Montra made one of the twins, that is the one we stamp. If not, the earliest basket is the original and the rest copied the name.</li>
          <li><b>Verified onchain.</b> Every address is checked against the Composite factory on Elysium, chain 99901, before it is shown as verified.</li>
        </ol>
        <p className="fine">TwinCheck is a read only checker. It cannot buy, sell or move anything, and it never asks for a wallet. Data comes from Montra's public catalogue plus live reads from Elysium. Always confirm the address before you buy. Built for the Montra Composites competition.</p>
      </section>
      <footer>TwinCheck. Same name. Different basket.</footer>
    </main>
  );
}
