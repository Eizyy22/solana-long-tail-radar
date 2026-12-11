# Research — CoinGecko Onchain API for Solana Long Tail Radar

Researched 2026-12-12 (WIB) from official CoinGecko documentation only.
No API key was used and no live API call was made during this research.

## Authentication (key type must match base URL + header)

| Plan | Base URL | Auth header |
| --- | --- | --- |
| Demo (free) | `https://api.coingecko.com/api/v3` | `x-cg-demo-api-key` |
| Paid (Pro etc.) | `https://pro-api.coingecko.com/api/v3` | `x-cg-pro-api-key` |

Source: CoinGecko API guides, e.g.
https://www.coingecko.com/learn/arc-chain-price-market-data-api-guide and
https://docs.coingecko.com/docs/data-delivery-methods.md

**Security decision:** the key is read only inside the serverless proxy
(`api/radar.js` → `lib/radar.mjs`) from the `COINGECKO_API_KEY` environment
variable and sent as a request header server-side. It is never shipped to the
browser, never placed in a URL, and never committed (`.env` is gitignored,
`.env.example` contains placeholders only).

## Endpoints used (all scoped to Solana, network id `solana`)

### 1. Trending Pools by Network
`GET /onchain/networks/{network}/trending_pools`
- Docs: https://docs.coingecko.com/reference/trending-pools-network
- Overview: https://docs.coingecko.com/reference/onchain-new-and-trending-pools-overview
- Query params used: `include=base_token,quote_token,dex`, `page=1`,
  `duration=24h` (documented values `5m`, `1h`, `6h`, `24h`; default `24h`).
- Purpose in app: pools with current momentum on Solana DEXes.

### 2. New Pools by Network
`GET /onchain/networks/{network}/new_pools`
- Docs: https://docs.coingecko.com/reference/latest-pools-network
- Query params used: `include=base_token,quote_token,dex`, `page=1`.
- CoinGecko's guide notes new-pool endpoints cover pools created in roughly
  the past 48 hours: https://www.coingecko.com/learn/how-to-track-new-tokens-onchain
- Purpose in app: the freshest long-tail launches, where pool age is a
  first-class risk signal.

### 3. Top Pools by Network
`GET /onchain/networks/{network}/pools`
- Docs: https://docs.coingecko.com/reference/top-pools-network.md
- Query params: `include` (`base_token`, `quote_token`, `dex`), `page`
  (default 1, up to 20 pools/page; pagination beyond 10 pages needs Analyst+),
  `sort` (`h24_tx_count_desc` default, or `h24_volume_usd_desc` — we use the
  latter), optional `include_gt_community_data` (default `false`, unused).
- Purpose in app: the liquid end of the long tail as a comparison baseline.

The proxy calls all three, merges, and de-duplicates by pool address,
tagging each pool with its source list (`trending` / `new` / `top`).

### Considered but not used
- `GET /onchain/pools/megafilter` — powerful filtering (networks, volume,
  reserve, pool age) but Analyst plan and above only, so it cannot be assumed
  for a hackathon key. Source: https://docs.coingecko.com/docs/defi-onchain-analytics
- `GET /onchain/pools/trending_search` — cross-network search trending, not
  Solana-scoped. Docs: https://docs.coingecko.com/reference/trending-search-pools
- `GET /onchain/categories/{category_id}/pools` — Analyst+ only.
  Docs: https://docs.coingecko.com/reference/pools-category
- Pool OHLCV / trades endpoints — good future detail-view additions, not
  needed for the radar snapshot. Overview:
  https://docs.coingecko.com/reference/onchain-pools-overview

## Response fields used

From the official reference examples/schemas for the three endpoints above
(pool object under `data[]`, related entities under `included[]` when
`include` is set):

- `data[].id`, `data[].attributes.address` — pool address (Solana account)
- `data[].attributes.name` — e.g. `TOKEN / SOL`
- `data[].attributes.pool_created_at` — ISO timestamp → pool age
- `data[].attributes.base_token_price_usd` — string-encoded number
- `data[].attributes.fdv_usd`, `data[].attributes.market_cap_usd`
  (nullable; docs note unverified market cap returns `null` and FDV may not
  be accurate for such tokens — the UI therefore shows FDV with that caveat)
- `data[].attributes.reserve_in_usd` — pool liquidity/reserve (can be
  negative in docs examples for brand-new pools → treated as missing)
- `data[].attributes.volume_usd.{m5,m15,m30,h1,h6,h24}`
- `data[].attributes.price_change_percentage.{m5,m15,m30,h1,h6,h24}`
- `data[].attributes.transactions.{m5,m15,m30,h1,h6,h24}.{buys,sells,buyers,sellers}`
- `data[].relationships.{base_token,quote_token,dex}.data.id`
- `included[]` token attributes: `address` (the Solana mint), `name`,
  `symbol`, `decimals`, `image_url`, `coingecko_coin_id`; dex `name`.

All numeric strings are parsed defensively (`Number(...)`, non-finite →
`null`) in `lib/radar.mjs`.

## Derived metrics (computed in the browser, formulas shown in UI + README)

- Turnover = `volume_usd.h24 / reserve_in_usd`
- FDV-to-liquidity = `fdv_usd / reserve_in_usd`
- Buy share = `transactions.h24.buys / (buys + sells)`
- Participation = `transactions.h24.buyers + sellers` (unique-ish traders)
- Pool age = now − `pool_created_at`
- Radar Score (0–100): turnover 30 + participation 25 + liquidity depth 15 +
  flow balance 15 + valuation sanity 15. It measures *signal quality /
  auditability*, not expected return, and is labelled as such.

## Solana integration points

- Every query is scoped to CoinGecko network id `solana`; only Solana DEX
  pools (Raydium, Orca, PumpSwap, Meteora, etc. as returned in `dex`) appear.
- Base-token mint addresses and pool addresses are shown with copy buttons
  and deep links to Solscan (`https://solscan.io/token/<mint>`,
  `https://solscan.io/account/<pool>`) so any insight can be verified
  on-chain in one click.
- Quote token (usually SOL / wrapped SOL) is displayed per pool.

## Attribution

"Data by CoinGecko" is shown in the header, above the results, and in the
footer, per hackathon rules. Sample mode is labelled "Sample data" wherever
it appears and never presented as live CoinGecko data.
