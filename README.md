# Play the Market — Solana Blitz v11

60-detik Long/Short battle vs harga SOL live, lawan Ghost Bot momentum,
event ronde bermultiplier. Prototipe web lokal yang bisa dimainkan sekarang.
Program Anchor `play-the-market` (initialize/delegate/flip/
settle_and_undelegate) sudah ter-build dan lulus test MagicSVM lokal
(alur ER penuh tanpa SOL devnet); VRF + oracle harga + sambungan frontend
masih **stub berlabel jelas** (lihat `BUILD-PLAN.md` untuk status nyata vs
stub, arsitektur, jadwal 15–22 Des 2026, dan risiko).

## Jalankan

```bash
cd ~/workspace/solana-blitz-v11
node server.mjs          # http://localhost:5173
node test/logic.test.mjs # unit test logika game
```

Tanpa dependensi, tanpa kunci API, tanpa wallet. Harga live dari API publik
Coinbase → Kraken → CoinGecko (Binance terblokir geo dari host ini).

## Struktur

- `index.html`, `src/app.js`, `src/styles.css` — UI game
- `src/logic.js` — logika murni (PnL, ronde, bot, event), ter-unit-test
- `src/price-feed.js` — feed harga NYATA + fallback simulasi berlabel
- `src/magicblock/config.js` — konstanta resmi docs MagicBlock (endpoint,
  validator devnet, antrian VRF)
- `src/magicblock/er-client.js` — STUB ER (+ health-check devnet NYATA)
- `src/magicblock/vrf-client.js` — STUB VRF lokal (tidak verifiable)
- `program/` — program Anchor `play-the-market` + test MagicSVM
  (`program/README.md`); `program/lib.rs.scaffold` kerangka awal historis
- `BUILD-PLAN.md` — rencana build hackathon 7 hari
