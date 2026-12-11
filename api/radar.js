// Vercel serverless function: GET /api/radar
// Reads COINGECKO_API_KEY from the server environment (see lib/radar.mjs).
// The key is never sent to the browser.
import { getRadar } from "../lib/radar.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const data = await getRadar(process.env);
    // Short shared cache: protects the API quota, data stays fresh enough
    // for a radar snapshot. Sample responses are not cached as live data.
    res.setHeader(
      "Cache-Control",
      data.source === "live" ? "public, s-maxage=60, stale-while-revalidate=120" : "no-store"
    );
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: "Radar proxy failed", detail: String(err?.message || err) });
  }
}
