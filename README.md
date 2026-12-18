# Play the Market — Solana Blitz v11

60-detik Long/Short battle vs harga SOL live, lawan Ghost Bot momentum,
event ronde bermultiplier. Prototipe web lokal yang bisa dimainkan sekarang.
Program Anchor `play-the-market` (initialize/delegate/request_event/
callback_event/flip/settle_and_undelegate/record_result) lulus test
MagicSVM lokal (alur ER penuh: VRF multiplier, validasi oracle Pyth,
leaderboard PDA). Frontend kini tersambung ke instruksi on-chain asli
(`src/magicblock/onchain-client.js`: builder 6 instruksi sesuai IDL +
wallet Phantom devnet, mode "On-chain devnet" di UI) dan teruji unit.
**Belum live:** program belum ter-deploy devnet (0 SOL devnet), jadi tx
on-chain belum terbukti live — UI menampilkannya apa adanya. Mode lokal
tanpa wallet tetap bisa dimainkan (event/leaderboard lokal berlabel stub).
Demo: `demo/play-the-market-demo.mp4`. Materi submit: `SUBMIT-MATERIAL.md`.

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
- `src/magicblock/onchain-client.js` — klien on-chain NYATA (6 ix + Phantom)
- `src/magicblock/er-client.js` — health-check ER devnet NYATA
- `src/magicblock/vrf-client.js` — STUB VRF lokal (tidak verifiable)
- `program/` — program Anchor `play-the-market` + test MagicSVM
  (`program/README.md`); `program/lib.rs.scaffold` kerangka awal historis
- `BUILD-PLAN.md` — rencana build hackathon 7 hari
