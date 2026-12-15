# program/ — Anchor program `play-the-market`

Program ID (local/devnet target): `7NxdM45ogDygecamStEoaTE3xHnD3wCVsosR9jx9iEgx`

Pola mengikuti contoh resmi MagicBlock `counter/anchor`
(`magicblock-labs/magicblock-engine-examples`, MIT):

- `initialize_round(round_id)` — base layer, buat PDA ronde
  `["round", player, round_id]`, mulai FLAT, event x1 belum resolved.
- `delegate_round(round_id)` — base layer, delegate PDA ke ER validator
  (remaining account pertama bila diberikan).
- `request_event(round_id, client_seed)` — ER, minta randomness VRF;
  `callback_event(randomness)` slot berikutnya menetapkan multiplier
  x1/x1.5/x2/x3 (50/25/15/10%). Pemain tidak bisa memilih event.
- `flip(round_id, direction)` — ER gasless, harga dari akun oracle Pyth
  `PriceUpdateV2` SOL/USD (owner/feed/umur/conf divalidasi), kunci PnL
  posisi lama (bps), buka posisi baru.
- `settle_and_undelegate(round_id)` — ER, settle di harga oracle, hitung
  poin (total bps × multiplier event), commit + undelegate ke base layer.
- `record_result(round_id)` — base layer, lipat ronde ke PDA leaderboard
  `["stats", player]` (rounds/total/best) dan tutup PDA ronde.

Label jujur interim (lihat `../BUILD-PLAN.md`): program belum ter-deploy
ke devnet (SOL devnet 0), jadi VRF/oracle/leaderboard terbukti di
MagicSVM lokal saja, belum dengan tx live. Frontend belum disambung ke
instruction baru ini.

## Build + test lokal (tanpa SOL devnet)

Toolchain: Solana 3.1.9, Anchor 1.0.2, Rust (docs MagicBlock).
`Cargo.lock` di-pin dari contoh counter resmi (anchor 1.0.2 +
ephemeral-rollups-sdk 0.16.2) supaya build bisa offline dari cache crate.

```bash
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"
cd program
CARGO_NET_OFFLINE=true anchor build
cargo test --offline --manifest-path tests-magicsvm-rs/Cargo.toml
```

Test MagicSVM menjalankan alur penuh lokal: initialize → delegate →
request VRF → callback → flip LONG/SHORT di harga oracle → settle →
record leaderboard, termasuk penolakan oracle basi dan double-record.
Jalankan test dari dalam `tests-magicsvm-rs/` agar config vendor terbaca.
