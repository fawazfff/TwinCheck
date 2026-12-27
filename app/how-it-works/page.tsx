import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "How TwinCheck works | Same name. Different basket.",
  description: "Type a name, see every Montra Composite twin, and learn what Made by Montra, The original, Same name only, recipe print and factory check mean.",
};
export default function HowItWorks() {
  return (
    <main>
      <header className="top"><nav className="pillnav">
        <a className="brand" href="/"><img className="logoimg" src="/logo.svg" alt="TwinCheck logo" width={36} height={36} />TwinCheck</a>
        <span className="navlinks"><a href="/">Check</a><a href="/how-it-works">How it works</a></span>
        <a className="cta" href="/">Check a basket ›</a>
      </nav></header>

      <section className="howhero">
        <p className="badge"><b>Plain words</b><i /> No wallet needed</p>
        <h1>How the check works</h1>
        <p className="lede">Anyone can make a Montra Composite and call it anything. So a name alone proves nothing. TwinCheck shows you every basket using that name, side by side, so you can spot the real one before you buy.</p>
      </section>

      <section className="steps">
        <article><span>1</span><h2>Type the name</h2><p>Type a name like Elon or Bedrock and press Enter. You can also paste a symbol, a Montra link, or the full basket address someone sent you. Tap the clear × inside the search box to wipe it and start again.</p></article>
        <article><span>2</span><h2>Twins get grouped</h2><p>Every basket with that exact name appears together. If only one basket has the name, we say so plainly: only one, no twin. Bedrock is like that. Nobody is copying the name.</p></article>
        <article><span>3</span><h2>Read the verdict first</h2><p>The blue verdict box at the top tells you the answer in one sentence, before any numbers. Then each card shows who made it, when, what tokens are inside, how much is held, and how many holders it has.</p></article>
        <article><span>4</span><h2>Confirm the address</h2><p>Copy the address from the card we stamped and compare it with the one you were about to buy. Same name is not enough. Same address is the proof.</p></article>
      </section>

      <section className="how">
        <h2>What the stamps mean</h2>
        <ol>
          <li><b>Made by Montra.</b> The Montra team itself created this basket. Elon and Bedrock carry this stamp. If twins exist, this is the real one and the others only copied the name.</li>
          <li><b>The original.</b> Montra made none of the twins, so the earliest basket wins. It came first. Later baskets copied the name, not the recipe.</li>
          <li><b>Same name only.</b> This basket uses the name but is not the Montra one and not the original. It can hold completely different tokens, so do not buy it by mistake.</li>
          <li><b>Only one, no twin.</b> Just one basket in the live catalogue has this exact name. The name is not being copied, but still check the address before you buy.</li>
          <li><b>Recipe print.</b> A short code built from the tokens, weights and claim mask inside the basket. A basket recipe never changes, so twins never share a print. Different print, different basket.</li>
          <li><b>Factory check.</b> We ask the Composite factory contract on Elysium, chain 99901, whether this address really came from the factory. Verified onchain means yes.</li>
        </ol>
        <p className="fine">TwinCheck is read only. It cannot buy, sell or move anything, and it never asks for a wallet. Data comes from Montra public catalogue plus live reads from Elysium. Built for the Montra Composites competition.</p>
        <a className="howbtn" href="/?q=Dowser">Try it on Dowser, the name with four baskets ›</a>
      </section>
      <footer><img className="logoimg small" src="/logo.svg" alt="TwinCheck logo" width={26} height={26} /> TwinCheck. Same name. Different basket. <a href="/">Back to the checker</a></footer>
    </main>
  );
}
