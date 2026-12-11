// Solana Long Tail Radar — frontend.
// Data comes from /api/radar (serverless proxy; the CoinGecko key never
// reaches this file). If the proxy is unreachable, clearly-labelled sample
// data is used so the demo still works end-to-end.
import { makeSamplePools } from "./sample-data.js";

const $ = (id) => document.getElementById(id);
const state = { pools: [], source: "sample", fetchedAt: null };

/* ---------- derived metrics + Radar Score (formulas shown in the UI) ---------- */

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function enrich(pool, now = Date.now()) {
  const liq = pool.reserveUsd;
  const vol24 = pool.volumeUsd?.h24 ?? null;
  const tx = pool.transactions?.h24 || null;
  const turnover = liq && vol24 !== null ? vol24 / liq : null;
  const fdvRatio = liq && pool.fdvUsd ? pool.fdvUsd / liq : null;
  const traders = tx ? (tx.buyers || 0) + (tx.sellers || 0) : null;
  const buyShare = tx && tx.buys + tx.sells > 0 ? tx.buys / (tx.buys + tx.sells) : null;
  const ageHours = pool.createdAt ? Math.max(0, (now - Date.parse(pool.createdAt)) / 3600_000) : null;

  const parts = {
    turnover: turnover === null ? 0 : (Math.min(turnover, 5) / 5) * 30,
    participation: traders === null ? 0 : 25 * (Math.log10(1 + traders) / Math.log10(501)),
    depth: liq ? 15 * clamp((Math.log10(liq) - 3) / (Math.log10(500_000) - 3), 0, 1) : 0,
    balance: buyShare === null ? 0 : 15 * (1 - Math.abs(buyShare - 0.5) * 2),
    valuation: fdvRatio === null ? 0
      : 15 * clamp((Math.log10(200) - Math.log10(Math.max(fdvRatio, 1))) / (Math.log10(200) - 1), 0, 1),
  };
  const score = Math.round(clamp(parts.turnover + parts.participation + parts.depth + parts.balance + parts.valuation, 0, 100));

  const flags = [];
  if (turnover !== null && turnover > 3) flags.push(["high-turnover", "High turnover", "warn"]);
  if (liq !== null && liq < 10_000) flags.push(["thin-liquidity", "Thin liquidity", "risk"]);
  if (fdvRatio !== null && fdvRatio > 50) flags.push(["fdv-stretched", "FDV ≫ liquidity", "risk"]);
  if (ageHours !== null && ageHours < 24) flags.push(["brand-new", "Brand new", "warn"]);
  if (buyShare !== null && (buyShare > 0.7 || buyShare < 0.3)) flags.push(["one-sided", "One-sided flow", "warn"]);
  if (traders !== null && traders > 1000) flags.push(["broad", "Broad participation", "good"]);

  return { ...pool, turnover, fdvRatio, traders, buyShare, ageHours, parts, score, flags };
}

/* ---------- formatting ---------- */

const usd = (v) => v === null || v === undefined ? "—"
  : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M`
  : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}k`
  : `$${v.toFixed(0)}`;
const price = (v) => v === null || v === undefined ? "—"
  : v >= 1 ? `$${v.toFixed(3)}` : `$${v.toPrecision(3)}`;
const ratio = (v) => v === null || v === undefined ? "—" : `${v.toFixed(2)}×`;
const pct = (v) => v === null || v === undefined ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
const age = (h) => h === null ? "—" : h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${h.toFixed(1)}h` : `${(h / 24).toFixed(1)}d`;
const shortAddr = (a) => a ? `${a.slice(0, 4)}…${a.slice(-4)}` : "—";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2200);
}

async function copyText(text, label) {
  try { await navigator.clipboard.writeText(text); toast(`${label} copied`); }
  catch { toast("Copy failed — select the text manually"); }
}

/* ---------- insight text (shareable) ---------- */

function insightText(p) {
  const flagText = p.flags.length ? ` Flags: ${p.flags.map((f) => f[1]).join(", ")}.` : "";
  const sampleNote = state.source === "sample" ? " (sample data demo)" : "";
  return `Solana long-tail radar${sampleNote}: $${p.baseToken.symbol} on ${p.dex} — Radar Score ${p.score}/100, turnover ${ratio(p.turnover)} (24h vol ${usd(p.volumeUsd?.h24)} vs ${usd(p.reserveUsd)} liquidity), ${p.traders ?? "—"} traders/24h, pool age ${age(p.ageHours)}, FDV/liquidity ${ratio(p.fdvRatio)}.${flagText} Data by CoinGecko. Not financial advice.`;
}

function snapshotText(pools) {
  const s = snapshotStats(pools);
  const sampleNote = state.source === "sample" ? " (sample data demo)" : "";
  return `Solana long tail right now${sampleNote}: ${s.count} pools scanned, median turnover ${ratio(s.medianTurnover)}, ${s.thinPct}% on thin liquidity (<$10k), ${s.newCount} pools younger than 24h. Highest signal quality: $${s.top?.baseToken.symbol} (${s.top?.score}/100). Data by CoinGecko. Not financial advice.`;
}

function median(values) {
  const v = values.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
}

function snapshotStats(pools) {
  const thin = pools.filter((p) => p.reserveUsd !== null && p.reserveUsd < 10_000).length;
  return {
    count: pools.length,
    medianTurnover: median(pools.map((p) => p.turnover)),
    thinPct: pools.length ? Math.round((thin / pools.length) * 100) : 0,
    newCount: pools.filter((p) => p.ageHours !== null && p.ageHours < 24).length,
    top: [...pools].sort((a, b) => b.score - a.score)[0] || null,
  };
}

/* ---------- rendering ---------- */

function renderSnapshot() {
  const s = snapshotStats(state.pools);
  const cards = [
    ["Pools scanned", s.count, "trending + new + top, de-duplicated"],
    ["Median turnover", ratio(s.medianTurnover), "24h volume ÷ liquidity"],
    ["Thin liquidity", `${s.thinPct}%`, "pools under $10k reserve"],
    ["Brand new", s.newCount, "pools younger than 24h"],
    ["Top signal quality", s.top ? `$${s.top.baseToken.symbol} · ${s.top.score}` : "—", s.top ? `on ${s.top.dex}` : ""],
  ];
  $("snapshot-cards").innerHTML = cards.map(([k, v, sub]) =>
    `<div class="card"><div class="card-k">${esc(k)}</div><div class="card-v">${esc(v)}</div><div class="card-sub">${esc(sub)}</div></div>`).join("");
  $("updated-at").textContent = state.fetchedAt
    ? `Updated ${new Date(state.fetchedAt).toLocaleTimeString()} · ${state.source === "live" ? "live CoinGecko data" : "sample data"}`
    : "";
}

function scoreClass(score) { return score >= 65 ? "good" : score >= 45 ? "warn" : "risk"; }

function poolCard(p, rank) {
  const change = p.priceChange?.h24;
  return `
  <article class="pool" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="Details for ${esc(p.baseToken.symbol)}">
    <div class="pool-rank">#${rank}</div>
    <div class="pool-main">
      <div class="pool-title">
        ${p.baseToken.imageUrl ? `<img class="token-img" src="${esc(p.baseToken.imageUrl)}" alt="" loading="lazy" onerror="this.remove()" />` : ""}
        <strong>$${esc(p.baseToken.symbol)}</strong>
        <span class="muted">${esc(p.baseToken.name || "")} / ${esc(p.quoteToken.symbol || "")} · ${esc(p.dex)}</span>
        ${p.sources.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}
        ${p.sample ? `<span class="tag tag-sample">sample</span>` : ""}
      </div>
      <div class="pool-flags">${p.flags.map((f) => `<span class="flag flag-${f[2]}">${esc(f[1])}</span>`).join("")}</div>
      <div class="pool-metrics">
        <span>Price <b>${price(p.priceUsd)}</b> <em class="${change >= 0 ? "up" : "down"}">${pct(change)} 24h</em></span>
        <span>Turnover <b>${ratio(p.turnover)}</b></span>
        <span>Liquidity <b>${usd(p.reserveUsd)}</b></span>
        <span>Vol 24h <b>${usd(p.volumeUsd?.h24)}</b></span>
        <span>Traders <b>${p.traders ?? "—"}</b></span>
        <span>Age <b>${age(p.ageHours)}</b></span>
        <span>FDV/liq <b>${ratio(p.fdvRatio)}</b></span>
      </div>
    </div>
    <div class="pool-score ${scoreClass(p.score)}" title="Radar Score: signal quality, not a buy signal">
      <div class="score-num">${p.score}</div><div class="score-label">Radar<br/>Score</div>
    </div>
  </article>`;
}

function applyFilters() {
  const q = $("f-search").value.trim().toLowerCase();
  const source = $("f-source").value;
  const flag = $("f-flag").value;
  const minLiq = Number($("f-minliq").value);
  const sort = $("f-sort").value;
  let list = state.pools.filter((p) => {
    if (source && !p.sources.includes(source)) return false;
    if (flag && !p.flags.some((f) => f[0] === flag)) return false;
    if (minLiq && (p.reserveUsd ?? 0) < minLiq) return false;
    if (q) {
      const hay = `${p.baseToken.symbol} ${p.baseToken.name || ""} ${p.dex} ${p.baseToken.address || ""} ${p.address || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const by = {
    score: (a, b) => b.score - a.score,
    turnover: (a, b) => (b.turnover ?? -1) - (a.turnover ?? -1),
    volume: (a, b) => (b.volumeUsd?.h24 ?? -1) - (a.volumeUsd?.h24 ?? -1),
    liquidity: (a, b) => (b.reserveUsd ?? -1) - (a.reserveUsd ?? -1),
    age: (a, b) => (a.ageHours ?? 1e9) - (b.ageHours ?? 1e9),
    momentum: (a, b) => (b.priceChange?.h24 ?? -1e9) - (a.priceChange?.h24 ?? -1e9),
  }[sort];
  list.sort(by);
  $("pool-list").innerHTML = list.length
    ? list.map((p, i) => poolCard(p, i + 1)).join("")
    : `<p class="muted">No pools match these filters. Loosen them and the long tail reappears.</p>`;
  $("status").textContent = `${list.length} of ${state.pools.length} pools · Data by CoinGecko${state.source === "sample" ? " · sample data demo" : ""}`;
  document.querySelectorAll(".pool").forEach((el) => {
    const open = () => openDetail(state.pools.find((p) => p.id === el.dataset.id));
    el.addEventListener("click", open);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
}

/* ---------- detail dialog ---------- */

function partBar(label, value, max) {
  const w = Math.round((value / max) * 100);
  return `<div class="part"><span>${label}</span><div class="bar"><i style="width:${w}%"></i></div><b>${value.toFixed(1)}/${max}</b></div>`;
}

function openDetail(p) {
  if (!p) return;
  const mint = p.baseToken.address;
  const xText = encodeURIComponent(insightText(p));
  $("detail-body").innerHTML = `
    <h2 id="detail-title">$${esc(p.baseToken.symbol)} <span class="muted">${esc(p.baseToken.name || "")} / ${esc(p.quoteToken.symbol || "")} · ${esc(p.dex)}</span></h2>
    ${p.sample ? `<p class="sample-note">Sample data — this pool is invented for demonstration.</p>` : ""}
    <div class="detail-score ${scoreClass(p.score)}"><span>${p.score}</span><small>Radar Score<br/>signal quality, not a buy signal</small></div>
    ${partBar("Turnover", p.parts.turnover, 30)}
    ${partBar("Participation", p.parts.participation, 25)}
    ${partBar("Liquidity depth", p.parts.depth, 15)}
    ${partBar("Flow balance", p.parts.balance, 15)}
    ${partBar("Valuation sanity", p.parts.valuation, 15)}
    <dl class="detail-grid">
      <div><dt>Price</dt><dd>${price(p.priceUsd)} (${pct(p.priceChange?.h1)} 1h · ${pct(p.priceChange?.h6)} 6h · ${pct(p.priceChange?.h24)} 24h)</dd></div>
      <div><dt>Turnover</dt><dd>${ratio(p.turnover)} — ${usd(p.volumeUsd?.h24)} vol ÷ ${usd(p.reserveUsd)} liquidity</dd></div>
      <div><dt>FDV / liquidity</dt><dd>${ratio(p.fdvRatio)} (FDV ${usd(p.fdvUsd)})</dd></div>
      <div><dt>Flow 24h</dt><dd>${p.transactions?.h24 ? `${p.transactions.h24.buys} buys / ${p.transactions.h24.sells} sells · buy share ${p.buyShare === null ? "—" : Math.round(p.buyShare * 100) + "%"}` : "—"}</dd></div>
      <div><dt>Traders 24h</dt><dd>${p.traders ?? "—"} (${p.transactions?.h24?.buyers ?? "—"} buyers, ${p.transactions?.h24?.sellers ?? "—"} sellers)</dd></div>
      <div><dt>Pool age</dt><dd>${age(p.ageHours)}${p.createdAt ? ` · created ${new Date(p.createdAt).toLocaleString()}` : ""}</dd></div>
      <div><dt>Token mint</dt><dd><code>${esc(shortAddr(mint))}</code> <button class="btn btn-ghost btn-small" data-copy="${esc(mint || "")}">Copy</button>
        ${mint && !p.sample ? `<a href="https://solscan.io/token/${esc(mint)}" target="_blank" rel="noopener">Solscan ↗</a>` : ""}</dd></div>
      <div><dt>Pool address</dt><dd><code>${esc(shortAddr(p.address))}</code> <button class="btn btn-ghost btn-small" data-copy="${esc(p.address || "")}">Copy</button>
        ${p.address && !p.sample ? `<a href="https://solscan.io/account/${esc(p.address)}" target="_blank" rel="noopener">Solscan ↗</a>` : ""}</dd></div>
    </dl>
    <div class="pool-flags">${p.flags.map((f) => `<span class="flag flag-${f[2]}">${esc(f[1])}</span>`).join("")}</div>
    <p class="insight">${esc(insightText(p))}</p>
    <div class="detail-actions">
      <button class="btn" id="copy-insight" type="button">Copy insight for X</button>
      <a class="btn btn-ghost" href="https://twitter.com/intent/tweet?text=${xText}" target="_blank" rel="noopener">Post on X ↗</a>
    </div>
    <p class="muted small">Data by CoinGecko. Verify the mint on-chain before acting. Not financial advice.</p>`;
  $("detail").hidden = false;
  $("copy-insight").addEventListener("click", () => copyText(insightText(p), "Insight"));
  document.querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", () => copyText(b.dataset.copy, "Address")));
}

/* ---------- data loading ---------- */

async function load() {
  $("status").textContent = "Loading radar…";
  try {
    const res = await fetch("/api/radar", { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`proxy HTTP ${res.status}`);
    const data = await res.json();
    state.source = data.source === "live" ? "live" : "sample";
    state.fetchedAt = data.fetchedAt;
    state.pools = (data.pools || []).map((p) => enrich(p));
    $("sample-banner").hidden = state.source === "live";
    if (state.source === "sample") $("sample-reason").textContent = data.reason || "Live CoinGecko data is not configured yet.";
  } catch (err) {
    // Proxy unreachable (e.g. static file preview): sample fallback.
    state.source = "sample";
    state.fetchedAt = new Date().toISOString();
    state.pools = makeSamplePools().map((p) => enrich(p));
    $("sample-banner").hidden = false;
    $("sample-reason").textContent = "The data proxy could not be reached, so the demo is running on sample data.";
  }
  renderSnapshot();
  applyFilters();
}

["f-search", "f-source", "f-flag", "f-minliq", "f-sort"].forEach((id) =>
  $(id).addEventListener("input", applyFilters));
$("refresh").addEventListener("click", load);
$("copy-snapshot").addEventListener("click", () => copyText(snapshotText(state.pools), "Snapshot"));
$("detail-close").addEventListener("click", () => { $("detail").hidden = true; });
$("detail").addEventListener("click", (e) => { if (e.target === $("detail")) $("detail").hidden = true; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("detail").hidden = true; });

load();
