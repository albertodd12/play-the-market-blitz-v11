# Kickoff log — 15 Des 2026

- 16:55 WIB run mulai; tunggu kickoff.
- 17:00 WIB verifikasi live sumber resmi:
  - Luma https://luma.com/9psgd8hp (crawl 10:00 UTC): tema resmi
    "Play the Market: Entertainment Finance", kickoff livestream 15 Des
    18:00 SGT, periode s.d. 22 Des 18:00 SGT (=17:00 WIB), hadiah
    500/250/150/100 USDC, syarat build pakai MagicBlock stack
    (zero-fee tx, VRF, privacy), General Admission 0 usd.
  - build.magicblock.app/?event=18&stage=blitz: judul "Solana Blitz V11
    Play the Market"; form submit masih "No open events to submit to
    right now" pukul 17:00 WIB — cek ulang berkala, jangan submit
    sebelum form resmi terbuka + kata eksplisit tuan.
- Registrasi: Albertod (14 Des, nama+email saja).
- Preflight jalur submit: GitHub albertodd12 login di mesin ini OK
  (gh auth, token scope repo); repo publik dibuat + scaffold ter-push:
  https://github.com/albertodd12/play-the-market-blitz-v11
  Submit final tetap butuh login Telegram di build.magicblock.app.
- Toolchain: Node 24.22.1, Anchor 1.0.2 (sudah ada), Solana CLI 3.1.9
  dipasang hari ini, Rust 1.89.0 dipasang hari ini.
- Contoh resmi di-clone: magicblock-labs/magicblock-engine-examples
  (lokal `examples/`, tidak di-commit) — pola ER di `counter/anchor`,
  pola VRF di `roll-dice`.
- Wallet devnet khusus hackathon: C416vVVE2JaXv1KEK9ErkoZtSfvoFPsRw98eJS9WsUyy
  (keypair lokal `.keys/`, gitignored). Airdrop RPC devnet ditutup resmi
  ("The RPC faucet is closed on this cluster"); faucet.solana.com menolak
  AI agent dan mengarahkan ke Proof of Work Faucet (`cargo install
  devnet-pow`) — jalur itu yang dipakai, jangan pakai faucet web.
- Build contoh counter resmi: `anchor build` rc=0, `public_counter.so`
  terhasil (retry ke-2; retry ke-1 gagal unduh crate crates.io lambat).
  Toolchain terbukti jalan di mesin ini.
- ER devnet-as + Solana devnet getHealth=ok.
- Unit test game lokal: lulus.

## Berikutnya (sesuai BUILD-PLAN)
1. Airdrop devnet sampai dapat SOL (retry tiap beberapa jam).
2. Build + test counter contoh (MagicSVM) sebagai bukti toolchain.
3. Program play-the-market dari pola counter: initialize/delegate/flip/settle.
4. VRF dari pola roll-dice; frontend sambung wallet devnet.
5. Cek form submit resmi terbuka; submit hanya atas kata eksplisit tuan
   sebelum 22 Des 17:00 WIB.
- Faucet devnetfaucet.org: GitHub albertodd12 terotorisasi, tapi syarat
  follow @ferric + post X — TIDAK dilakukan (aturan tanpa X tuan).
- Faucet QuickNode: ditolak, wallet wajib punya saldo mainnet kecil.
- devnet-pow: install gagal 2x (crates.io transfer timeout); lagipula
  payer tetap butuh >=5000 lamport untuk fee, jadi PoW tidak bisa
  bootstrap dari saldo 0.
- Saldo devnet wallet hackathon + Phantom: 0 SOL (dicek live).
- Opsi buka blokir SOL devnet: (a) tuan airdrop manual 1x di
  faucet.solana.com ke alamat di atas, (b) tuan izinkan post X untuk
  devnetfaucet.org 20 SOL, (c) lanjut local validator/MagicSVM dulu
  sambil retry faucet lain. Build lokal tidak berhenti.
