# Deploy checklist — Solana Long Tail Radar

Deadline submit Superteam: **15 Dec 2026, 23:59 UTC** (16 Dec 06:59 WIB).
Paket submit: live demo URL, repo GitHub publik, video demo ≤3 menit, README.

## 1. Repo GitHub publik (akun Eizyy22)

Repo lokal sudah di-init + commit pertama (`main`). Yang belum: repo publik di GitHub.

Cara tercepat (di browser HP, login GitHub Eizyy22):
1. Buka https://github.com/new
2. Repository name: `solana-long-tail-radar`, Public, JANGAN centang README/.gitignore/LICENSE (sudah ada di lokal).
3. Create repository, lalu kabari Medusa URL-nya — push dari mesin ini butuh kredensial GitHub (token/login), jadi langkah push dilakukan setelah login GitHub tersedia di browser/mesin.

Alternatif: login GitHub di cloud browser Medusa, lalu Medusa yang buat repo + push.

## 2. Hosting live demo (Vercel, gratis)

1. Buka https://vercel.com — Sign up / Log in with GitHub (Eizyy22).
2. Add New → Project → import `solana-long-tail-radar`.
3. Framework Preset: Other. Build Command: kosong. Output Directory: kosong (root).
4. Environment Variables (set sebelum/sesudah deploy pertama, lalu redeploy):
   - `COINGECKO_API_KEY` = key Analyst dari email CoinGecko (JANGAN commit ke repo, JANGAN kirim di chat)
   - `COINGECKO_API_PLAN` = `pro` untuk key Analyst berbayar/komplimen (host pro-api.coingecko.com, header x-cg-pro-api-key). Kalau key ternyata demo, pakai `demo`.
5. Deploy → dapat URL `https://solana-long-tail-radar.vercel.app` (atau sejenisnya).
6. Verifikasi: buka URL, banner "Sample data" harus hilang dan data live tampil; cek tidak ada key di view-source/network response.

Catatan: tanpa env key pun demo tetap jalan dengan sample data berlabel — tapi untuk penilaian, data live jauh lebih kuat.

## 3. Video demo ≤3 menit (YouTube/Loom/X, bisa dibuka siapa pun dengan link)

Alur (Bahasa Inggris, subtitle bila perlu):
1. (0:00–0:20) Masalah: ribuan pool long-tail Solana, sulit bedakan aktivitas sehat vs likuiditas tipis/FDV menggelembung.
2. (0:20–0:50) Snapshot pasar + Radar Score: tunjukkan rumus transparan di UI.
3. (0:50–1:40) Filter flag "Thin liquidity" / "FDV ≫ liquidity", sortir, buka detail satu pool: breakdown skor, mint, link Solscan.
4. (1:40–2:20) Copy insight → posting X (shareability), atribusi CoinGecko terlihat.
5. (2:20–3:00) Cara kerja: CoinGecko onchain API (trending/new/top-volume pools Solana) lewat serverless proxy, key tidak terekspos; keterbatasan jujur (FDV token unverified bisa tidak akurat, skor bukan sinyal beli).

## 4. Submit di Superteam

Listing: https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data
Siapkan: live demo URL, repo URL, video URL, deskripsi proyek (dari README), bagian How CoinGecko API is used + How Solana is used.
Build in public di X (disarankan, bukan wajib): tag @coingecko_api dan @superteam.
