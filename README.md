# TwinCheck

**Same name. Different basket.**

Anyone can make a Montra Composite and call it anything. Two baskets can both say Elon and hold completely different tokens. TwinCheck shows every basket sharing a name, who made it, when, what is inside, and which one Montra itself made.

Live: https://twincheck-eight.vercel.app

## One minute demo

1. Open the site. It loads every live Composite and shows the names with twins first. Right now Dowser has 4 baskets and DeepFi has 3.
2. Search Elon. One basket is stamped Made by Montra. Any later Elon would be stamped Same name only.
3. Compare the cards: creator, created date, held inside, holders, pool, factory check, and the recipe print. Twins never share a recipe print.
4. Copy a check link and send it to whoever shared the basket with you.

You can also paste a full Composite link or address, for example a link someone sent you in chat, and TwinCheck jumps straight to that basket and its twins.

## How it works

- Catalogue, creators, recipes and market data come from Montra's public API, the same API the Composites site runs on.
- Every basket is then verified onchain on Elysium, chain 99901: `isComposite` on the Composite factory, plus its `claimMask`.
- The recipe print is a short fingerprint of the basket address, its tokens, their weights and its claim mask. The recipe is fixed forever, so the print never changes.
- Verdict rule: if Montra made one of the twins, that one wins. If not, the earliest basket is the original and later ones copied the name.

## Safety

TwinCheck is read only. No wallet, no buying, no selling, nothing to sign. It exists so you check the address before you buy somewhere else.

## Run it

```bash
npm install
npm test
npm run build
npm start
```

Built for the Montra Composites competition. MIT license.
