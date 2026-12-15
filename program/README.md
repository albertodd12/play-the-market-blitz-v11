# program/ — scaffold Anchor (belum dikompilasi)

`lib.rs.scaffold` adalah kerangka, **bukan** program yang sudah jalan.
Belum ada `Anchor.toml`, belum ada keypair program, belum ter-deploy di mana pun.

Jalur tercepat menyambungkannya (7 hari hackathon):

1. Clone contoh resmi, jangan mulai dari nol:
   - ER: `magicblock-labs/magicblock-engine-examples` → `anchor-counter`
   - VRF: repo yang sama → `roll-dice` (request + callback), plus
     `magicblock-labs/solana-vrf` untuk SDK `ephemeral-vrf-sdk`
2. Salin pola delegate/commit/undelegate dari counter ke PDA `PlayerRound`.
3. Salin pola request/callback VRF dari roll-dice untuk event ronde.
4. Deploy ke **devnet** saja. Wallet devnet diisi dari faucet devnet
   (SOL devnet tidak bernilai; jangan pernah pakai kunci mainnet di sini).

Detail jadwal + risiko: `../BUILD-PLAN.md`.
