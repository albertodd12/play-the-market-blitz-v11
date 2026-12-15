# program/ — Anchor program `play-the-market`

Program ID (local/devnet target): `7NxdM45ogDygecamStEoaTE3xHnD3wCVsosR9jx9iEgx`

Pola mengikuti contoh resmi MagicBlock `counter/anchor`
(`magicblock-labs/magicblock-engine-examples`, MIT):

- `initialize_round(round_id, start_price_e6, event_multiplier_x10)` —
  base layer, buat PDA ronde `["round", player, round_id]`, mulai FLAT.
- `delegate_round(round_id)` — base layer, delegate PDA ke ER validator
  (remaining account pertama bila diberikan).
- `flip(round_id, direction, price_e6)` — ER gasless, kunci PnL posisi
  lama (bps), buka posisi baru.
- `settle_and_undelegate(round_id, price_e6)` — ER, hitung poin
  (total bps × multiplier event), commit + undelegate ke base layer.

Label jujur interim (lihat `../BUILD-PLAN.md`):

- Harga masih kiriman klien (`price_e6` = USD × 1e6) sampai langkah oracle
  on-chain selesai — settle **belum** anti-cheat.
- Multiplier event diset saat initialize sampai VRF request/callback
  selesai.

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
flip LONG → flip SHORT → settle_and_undelegate, lalu assert state
ter-commit di base layer dan PDA kembali dimiliki program ini.
