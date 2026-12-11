# Solana Long Tail Radar

**Signal quality for Solana's long-tail DEX pools — not another price list.**

Built for the Superteam Earn *Long Tail* hackathon, **Analytics, Data & Media**
track, powered by the CoinGecko API. Data by CoinGecko.

Most long-tail screeners sort by price change and call it insight. The Radar
instead answers one question for every pool: **how much real, broad,
two-sided activity stands behind these numbers?** It merges CoinGecko's
trending, new, and top Solana pools, then scores each pool on transparent,
auditable formulas — and turns the result into a one-click shareable insight.

## Features

- **Three CoinGecko feeds, one radar** — trending pools, new pools, and top
  pools by 24h volume on Solana, merged and de-duplicated by pool address,
  each pool tagged with the feed(s) it came from.
- **Radar Score (0–100)** — signal quality, not a buy signal. Every component
  is shown per pool with its exact formula (see below).
- **Insight flags** — High turnover, Thin liquidity, FDV ≫ liquidity,
  Brand new, One-sided flow, Broad participation.
- **Long-tail snapshot** — pools scanned, median turnover, % on thin
  liquidity, brand-new count, top signal quality — copyable as an X post.
- **Filters & sorting** — search (symbol, name, DEX, mint), feed, flag,
  minimum liquidity; sort by score, turnover, volume, liquidity, age, momentum.
- **Pool detail view** — score breakdown bars, price windows, flow, traders,
  token mint + pool address with copy buttons and Solscan deep links.
- **Shareable insight** — one click copies a ready-to-post summary, or opens
  the X composer pre-filled.
- **Sample-data mode** — with no API key configured (or if the live request
  fails), the app runs end-to-end on clearly-labelled invented data, so the
  demo never shows a blank page. Sample data is never presented as live.

## How CoinGecko API is used

All data comes from the CoinGecko **onchain DEX API**, scoped to network id
`solana`, called **server-side only** from `lib/radar.mjs` (via the
`/api/radar` serverless function). The API key lives in the
`COINGECKO_API_KEY` environment variable and is sent as a header
(`x-cg-demo-api-key` for Demo keys, `x-cg-pro-api-key` for paid keys, matched
to the correct base URL). **The key never reaches the browser.**

| Endpoint | Purpose |
| --- | --- |
| `GET /onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1&duration=24h` | Pools with current momentum |
| `GET /onchain/networks/solana/new_pools?include=base_token,quote_token,dex&page=1` | Freshest long-tail launches (pool age as a risk signal) |
| `GET /onchain/networks/solana/pools?include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc` | Liquid end of the long tail as a baseline |

Fields used: pool address/name/`pool_created_at`, `base_token_price_usd`,
`fdv_usd`, `market_cap_usd`, `reserve_in_usd`, `volume_usd` and
`price_change_percentage` and `transactions` (buys/sells/buyers/sellers)
across h1/h6/h24, plus included base/quote token metadata (mint address,
symbol, name, image) and DEX name. Full research notes with documentation
links are in [RESEARCH.md](RESEARCH.md).

Attribution: **"Data by CoinGecko"** is displayed in the header, above the
results, in the methodology section, in every pool detail, in the footer,
and inside every shareable insight text.

## How Solana is used

- Every query targets CoinGecko network id **`solana`** — only Solana DEX
  pools (Raydium, Orca, PumpSwap, Meteora, … as returned by the API) appear.
- The product is built around Solana long-tail structure: quote token
  (usually SOL) per pool, pool age in minutes/hours for fresh launches, and
  liquidity depth in USD against FDV.
- Every pool shows its **base-token mint address** and **pool address** with
  copy buttons and **Solscan** deep links
  (`solscan.io/token/<mint>`, `solscan.io/account/<pool>`), so any insight
  can be verified on-chain in one click before acting on it.

## Radar Score formulas

Derived metrics: `turnover = volume_24h / liquidity`,
`FDV ratio = fdv_usd / liquidity`, `buy share = buys / (buys + sells)`,
`traders = buyers + sellers` (24h), `age = now − pool_created_at`.

| Component | Max | Formula |
| --- | --- | --- |
| Turnover | 30 | `min(turnover, 5) / 5 × 30` |
| Participation | 25 | `25 × log10(1 + traders) / log10(501)` |
| Liquidity depth | 15 | log scale, $1k → 0 pts, $500k → 15 pts |
| Flow balance | 15 | `15 × (1 − \|buy share − 0.5\| × 2)` |
| Valuation sanity | 15 | FDV ratio log scale, ≤10× → 15 pts, ≥200× → 0 pts |

Flags: High turnover > 3× · Thin liquidity < $10k · FDV ≫ liquidity > 50× ·
Brand new < 24h · One-sided flow buy share > 70% or < 30% ·
Broad participation > 1,000 traders/24h.

## Local setup

Requires Node.js ≥ 18. No dependencies, no build step.

```bash
# 1) Sample-data mode (no key needed)
npm start
# → http://localhost:4173

# 2) Live CoinGecko data
cp .env.example .env   # then put your real key in .env (never commit it)
COINGECKO_API_KEY=your-key COINGECKO_API_PLAN=demo npm start
# COINGECKO_API_PLAN=pro for paid keys
```

`server.mjs` serves the static frontend and `/api/radar` using the exact
same proxy logic as the deployed serverless function.

## Deployment (Vercel)

1. Import this repository into Vercel (framework preset: *Other*; no build
   command, no output directory — static files + `api/radar.js`).
2. In **Project Settings → Environment Variables**, set
   `COINGECKO_API_KEY` (your key) and `COINGECKO_API_PLAN` (`demo` or `pro`).
3. Deploy. `/api/radar` responses are cached at the edge for 60s
   (`s-maxage=60, stale-while-revalidate=120`) to protect API quota.

Any static host with serverless functions works the same way: serve
`index.html`, `styles.css`, `app.js`, `sample-data.js` statically and run
`api/radar.js` (or an equivalent wrapper around `lib/radar.mjs`) server-side
with the key in environment variables.

## Project structure

```
index.html          UI shell (attribution, filters, methodology)
styles.css          Radar theme, responsive layout
app.js              Scoring, flags, rendering, detail view, share text
sample-data.js      Clearly-labelled invented data for demo/fallback mode
api/radar.js        Vercel serverless function (GET /api/radar)
lib/radar.mjs       CoinGecko proxy: auth, 3 feeds, merge, normalize, fallback
server.mjs          Local dev server (static + same /api/radar logic)
RESEARCH.md         Endpoint research from official CoinGecko docs
.env.example        Placeholder env vars (no real key)
```

## Honest limitations

- **Score ≠ prediction.** The Radar Score measures how auditable and broadly
  supported a pool's activity looks. It says nothing about future price and
  is not financial advice.
- **FDV can mislead.** CoinGecko notes market cap may be `null` for
  unverified tokens and FDV may not be accurate for them; the valuation
  component inherits that uncertainty.
- **One pool ≠ whole market.** A token may trade in several pools; this app
  scores pools, not tokens.
- **Wash trading exists.** Turnover and trader counts can be inflated; flags
  and flow balance mitigate but cannot eliminate this.
- **First page only.** Each feed reads page 1 (up to 20 pools) to respect
  API quotas; deeper pagination is a straightforward extension.
- **Sample mode is invented.** Without a key, every number is fictional and
  labelled as such in the UI, per-pool tags, and share text.

## License

MIT. Market data: Data by CoinGecko. Not financial advice.
