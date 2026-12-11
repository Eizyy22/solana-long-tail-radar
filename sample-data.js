// Clearly-labelled SAMPLE data for Solana Long Tail Radar.
//
// These pools, tokens, addresses and numbers are invented for demonstration
// only. They are shaped exactly like the normalized output of lib/radar.mjs
// so the UI works end-to-end before a real CoinGecko API key is configured,
// or if the live proxy is unreachable. Never present this as live data.

const SOL = { symbol: "SOL", name: "Wrapped SOL", address: "So11111111111111111111111111111111111111112" };
const USDC = { symbol: "USDC", name: "USD Coin", address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" };

// ageHours, reserveUsd, volume24h, fdvUsd, priceUsd, change h1/h6/h24,
// buys, sells, buyers, sellers (24h), dex, sources
const ROWS = [
  ["MOONCAT", "Moon Cat Society", "Raydium", ["trending", "top"], 312, 486000, 912000, 4200000, 0.00421, 6.2, 18.4, 42.1, 5210, 3980, 2140, 1690],
  ["SPLASH", "Splash Protocol", "Orca", ["trending"], 96, 128500, 402000, 1850000, 0.00187, -3.1, 9.8, 27.5, 2875, 2410, 1210, 1045],
  ["TINYAI", "Tiny Agent", "PumpSwap", ["new", "trending"], 5.5, 18400, 96500, 612000, 0.000612, 22.6, 64.0, 118.0, 1640, 890, 720, 410],
  ["DRIP", "Drip Finance", "Meteora", ["top"], 1440, 925000, 388000, 9800000, 0.0098, 0.8, 2.1, 5.4, 1980, 1765, 940, 865],
  ["GHOST9", "Ghost Nine", "Raydium", ["new"], 1.2, 3900, 21400, 388000, 0.000388, 48.0, 96.0, 210.0, 640, 210, 388, 96],
  ["ORBITX", "Orbit X", "Orca", ["trending", "top"], 720, 264000, 301000, 3100000, 0.0031, -1.4, -4.2, 11.9, 1545, 1490, 760, 735],
  ["PAPER", "Paper Hands Club", "PumpSwap", ["new"], 18, 9700, 58100, 905000, 0.000905, -12.8, 31.0, 74.0, 980, 1015, 455, 470],
  ["KELP", "Kelp DAO Solana", "Meteora", ["top"], 2160, 612000, 174000, 7400000, 0.0074, 0.3, 1.2, 3.1, 860, 790, 430, 405],
  ["VOLT", "Volt Runner", "Raydium", ["trending"], 54, 47200, 188000, 1240000, 0.00124, 9.4, 21.7, 58.3, 2130, 1320, 905, 610],
  ["MIST", "Mist Walker", "PumpSwap", ["new"], 0.6, 1650, 4200, 264000, 0.000264, 85.0, 140.0, 260.0, 310, 74, 205, 41],
  ["ANCHOR9", "Anchor Nine", "Orca", ["top"], 4320, 1180000, 522000, 15200000, 0.0152, -0.6, 0.9, 2.8, 2410, 2280, 1180, 1105],
  ["FABLE", "Fable Worlds", "Meteora", ["trending"], 168, 83100, 96400, 2680000, 0.00268, 2.2, -6.5, -14.2, 720, 940, 365, 455],
];

// Deterministic fake base58-looking addresses (sample only, not real accounts).
function fakeAddress(seed) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let x = seed * 2654435761 % 4294967296;
  let out = "";
  for (let i = 0; i < 44; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    out += alphabet[x % alphabet.length];
  }
  return out;
}

export function makeSamplePools(now = Date.now()) {
  return ROWS.map((r, i) => {
    const [symbol, name, dex, sources, ageHours, reserveUsd, vol24, fdvUsd,
      priceUsd, ch1, ch6, ch24, buys, sells, buyers, sellers] = r;
    const quote = i % 4 === 3 ? USDC : SOL;
    return {
      id: `sample-${symbol.toLowerCase()}`,
      address: fakeAddress(i + 11),
      name: `${symbol} / ${quote.symbol}`,
      dex,
      sources,
      createdAt: new Date(now - ageHours * 3600_000).toISOString(),
      priceUsd,
      fdvUsd,
      marketCapUsd: null,
      reserveUsd,
      volumeUsd: { h1: vol24 / 14, h6: vol24 / 3.1, h24: vol24 },
      priceChange: { h1: ch1, h6: ch6, h24: ch24 },
      transactions: {
        h1: { buys: Math.round(buys / 13), sells: Math.round(sells / 13), buyers: Math.round(buyers / 11), sellers: Math.round(sellers / 11) },
        h24: { buys, sells, buyers, sellers },
      },
      baseToken: { symbol, name, address: fakeAddress(i + 101), imageUrl: null, coingeckoCoinId: null },
      quoteToken: { symbol: quote.symbol, name: quote.name, address: quote.address },
      sample: true,
    };
  });
}
