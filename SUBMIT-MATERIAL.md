# Submit material — Solana Blitz v11 (Play the Market)

Status 18 Des 2026: form https://build.magicblock.app/?event=18&stage=blitz
masih "No open events to submit to right now" (dicek 18 Des ~12:40 WIB).
Cron `solana-blitz-submit-form-watch` cek tiap 6 jam, lapor saat terbuka.
**Submit final menunggu kata eksplisit user. Deadline 22 Des 2026 17:00 WIB.**

## Isi submit (siap salin)

- **Project:** Play the Market
- **Tagline:** 60-second Long/Short battle against the live SOL price — flips
  settle gaslessly inside a MagicBlock Ephemeral Rollup, the round multiplier
  is drawn by MagicBlock VRF, flip/settle prices come from a Pyth oracle
  account validated on-chain (never from the client), and final points are
  committed back to Solana into a leaderboard PDA.
- **Repo:** https://github.com/albertodd12/play-the-market-blitz-v11
- **Demo video:** `demo/play-the-market-demo.mp4` (24 dtk, ronde 15 dtk vs
  harga SOL live, menang 36 vs 0) — upload ke YouTube/Loom saat form minta URL.
- **Screenshot:** `demo/screenshot-round.png`

## Yang nyata vs belum live (jujur, jangan diubah jadi klaim lebih)

| Bagian | Status | Bukti |
|---|---|---|
| Game loop vs harga SOL live | NYATA | demo video, badge LIVE Coinbase |
| Program Anchor (initialize/delegate/request_event/callback/flip/settle/record) | NYATA lokal | MagicSVM full ER flow pass, Rust 4/4 |
| VRF multiplier + Pyth oracle validation + leaderboard PDA | NYATA lokal | MagicSVM: stale price ditolak, anti-double-record |
| Frontend on-chain client (6 ix builder + Phantom devnet) | NYATA, teruji unit | `test/onchain-client.test.mjs` ALL PASS |
| Oracle Pyth SOL/USD terbaca di ER devnet | NYATA live read | akun 7UVimf…jLiE owner rec5EK… di devnet-as, 18 Des |
| Deploy program ke devnet + tx live | **BELUM** | 0 SOL devnet, faucet menolak GitHub baru; program id 7NxdM4… account null di devnet |
| Mode lokal (tanpa wallet) | STUB berlabel | event acak lokal, leaderboard localStorage |

## Sisa sebelum submit

1. Form terbuka (dipantau cron 6 jam).
2. Upload demo video, dapat URL publik.
3. (Opsional, nilai plus besar) Dapat devnet SOL → deploy program →
   1 ronde on-chain live → cantumkan tx signature di submit.
4. Kata eksplisit user untuk submit final.
