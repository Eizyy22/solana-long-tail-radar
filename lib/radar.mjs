// Server-side CoinGecko proxy logic for Solana Long Tail Radar.
//
// The API key is read ONLY here, from the COINGECKO_API_KEY environment
// variable, and sent as a header to CoinGecko. It never reaches the browser.
//
// Endpoints (official docs, see RESEARCH.md):
//   GET /onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1&duration=24h
//   GET /onchain/networks/solana/new_pools?include=base_token,quote_token,dex&page=1
//   GET /onchain/networks/solana/pools?include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc

import { makeSamplePools } from "../sample-data.js";

const NETWORK = "solana";
const INCLUDE = "base_token,quote_token,dex";

const PLANS = {
  demo: { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" },
  pro: { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" },
};

const FEEDS = [
  { source: "trending", path: `/onchain/networks/${NETWORK}/trending_pools`, params: { include: INCLUDE, page: "1", duration: "24h" } },
  { source: "new", path: `/onchain/networks/${NETWORK}/new_pools`, params: { include: INCLUDE, page: "1" } },
  { source: "top", path: `/onchain/networks/${NETWORK}/pools`, params: { include: INCLUDE, page: "1", sort: "h24_volume_usd_desc" } },
];

function num(v) {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function positiveOrNull(v) {
  const n = num(v);
  return n !== null && n > 0 ? n : null;
}

function txWindow(t) {
  if (!t) return null;
  return {
    buys: num(t.buys) ?? 0,
    sells: num(t.sells) ?? 0,
    buyers: num(t.buyers) ?? 0,
    sellers: num(t.sellers) ?? 0,
  };
}

function normalizePool(item, includedById, source) {
  const a = item.attributes || {};
  const rel = item.relationships || {};
  const baseInc = includedById.get(rel.base_token?.data?.id);
  const quoteInc = includedById.get(rel.quote_token?.data?.id);
  const dexInc = includedById.get(rel.dex?.data?.id);
  const base = baseInc?.attributes || {};
  const quote = quoteInc?.attributes || {};
  return {
    id: item.id,
    address: a.address || null,
    name: a.name || "Unknown pool",
    dex: dexInc?.attributes?.name || rel.dex?.data?.id || "Unknown DEX",
    sources: [source],
    createdAt: a.pool_created_at || null,
    priceUsd: positiveOrNull(a.base_token_price_usd),
    fdvUsd: positiveOrNull(a.fdv_usd),
    marketCapUsd: positiveOrNull(a.market_cap_usd),
    // Docs examples show reserve can be negative for brand-new pools.
    reserveUsd: positiveOrNull(a.reserve_in_usd),
    volumeUsd: {
      h1: num(a.volume_usd?.h1),
      h6: num(a.volume_usd?.h6),
      h24: num(a.volume_usd?.h24),
    },
    priceChange: {
      h1: num(a.price_change_percentage?.h1),
      h6: num(a.price_change_percentage?.h6),
      h24: num(a.price_change_percentage?.h24),
    },
    transactions: {
      h1: txWindow(a.transactions?.h1),
      h24: txWindow(a.transactions?.h24),
    },
    baseToken: {
      symbol: base.symbol || (a.name || "?").split("/")[0].trim(),
      name: base.name || null,
      address: base.address || null,
      imageUrl: base.image_url || null,
      coingeckoCoinId: base.coingecko_coin_id || null,
    },
    quoteToken: {
      symbol: quote.symbol || (a.name || "").split("/")[1]?.trim() || null,
      name: quote.name || null,
      address: quote.address || null,
    },
    sample: false,
  };
}

async function fetchFeed(feed, plan, apiKey, fetchImpl) {
  const url = new URL(plan.base + feed.path);
  for (const [k, v] of Object.entries(feed.params)) url.searchParams.set(k, v);
  const res = await fetchImpl(url, {
    headers: { accept: "application/json", [plan.header]: apiKey },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`${feed.source} feed HTTP ${res.status}`);
  const json = await res.json();
  const includedById = new Map((json.included || []).map((x) => [x.id, x]));
  return (json.data || []).map((item) => normalizePool(item, includedById, feed.source));
}

/**
 * Returns { source: "live" | "sample", reason?, fetchedAt, pools }.
 * Falls back to clearly-labelled sample data when no key is configured or
 * every live feed fails, so the demo always works end-to-end.
 */
export async function getRadar(env = process.env, fetchImpl = fetch) {
  const fetchedAt = new Date().toISOString();
  const apiKey = (env.COINGECKO_API_KEY || "").trim();
  if (!apiKey) {
    return { source: "sample", reason: "COINGECKO_API_KEY is not configured on the server.", fetchedAt, pools: makeSamplePools() };
  }
  const plan = PLANS[(env.COINGECKO_API_PLAN || "demo").toLowerCase()] || PLANS.demo;

  const settled = await Promise.allSettled(FEEDS.map((f) => fetchFeed(f, plan, apiKey, fetchImpl)));
  const byAddress = new Map();
  const failures = [];
  settled.forEach((result, i) => {
    if (result.status === "rejected") {
      failures.push(`${FEEDS[i].source}: ${result.reason?.message || "request failed"}`);
      return;
    }
    for (const pool of result.value) {
      const key = pool.address || pool.id;
      const existing = byAddress.get(key);
      if (existing) {
        for (const s of pool.sources) if (!existing.sources.includes(s)) existing.sources.push(s);
      } else {
        byAddress.set(key, pool);
      }
    }
  });

  const pools = [...byAddress.values()];
  if (pools.length === 0) {
    return {
      source: "sample",
      reason: `Live CoinGecko request failed (${failures.join("; ") || "empty response"}). Showing sample data.`,
      fetchedAt,
      pools: makeSamplePools(),
    };
  }
  return { source: "live", partialFailures: failures, fetchedAt, pools };
}
