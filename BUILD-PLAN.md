# BUILD-PLAN — Play the Market (Solana Blitz v11)

Tema: **Play the Market: Entertainment Finance**. Jendela build 15–22 Des 2026
(submit paling lambat 22 Des; sumber publik menyebut 15 Des 18:00 – 22 Des 18:00
UTC+8, hadiah 500/250/150 USDC + 100 Wizardio's Choice — **verifikasi ulang di
build.magicblock.app saat registrasi, angka ini dari listing pihak ketiga**).
Syarat inti: bangun dengan stack MagicBlock (ER / VRF / dll).

## Game: satu mekanik

**60-detik Long/Short Battle.** Harga SOL live bergerak; pemain memegang posisi
LONG/SHORT/FLAT dan boleh flip kapan pun, PnL terkunci tiap flip. Lawan:
Ghost Bot momentum. Di awal ronde, **event** (Pasar Tenang x1 / Volatilitas x2 /
Turbo x1.5 / High Risk x3) menentukan multiplier poin. Skor = PnL% × 1000 ×
multiplier. Durasi 15/30 dtk disediakan untuk demo cepat juri; 60 dtk default.

Kenapa mekanik ini cocok untuk MagicBlock (narasi submit):
- Flip tiap beberapa detik = transaksi frekuensi tinggi → **ER gasless,
  latensi rendah** adalah alasan teknisnya, bukan tempelan.
- Event ronde harus adil & tak bisa dipilih pemain → **VRF** (request di dalam
  ER gratis menurut docs pricing; di base layer berbayar kecil per request).
- Skor final di-commit dari ER ke Solana → leaderboard yang bisa diverifikasi.

## Status scaffold (14 Des 2026) — nyata vs stub

| Bagian | Status | Bukti |
|---|---|---|
| Harga SOL live (Coinbase→Kraken→CoinGecko) | **NYATA** | Diuji hidup: Coinbase $57.60, Kraken $57.60, CoinGecko $57.68. Browser host ini tak bisa egress langsung (`ERR_TUNNEL_CONNECTION_FAILED`), jadi `server.mjs` mem-proxy `/api/price` + `/api/er-health`; E2E Playwright: badge LIVE $57.72, ronde 15 dtk selesai, leaderboard terisi, 0 page error |
| Binance public API | **DIBLOKIR** dari host ini (geo-restricted) | Respons "Service unavailable from a restricted location" — jangan jadi sumber utama |
| Health-check ER devnet | **NYATA** (read-only) | `getHealth=ok`: devnet-as, devnet-us, devnet.magicblock.app, rpc.magicblock.app/devnet, api.devnet.solana.com |
| Game loop, skor, bot, leaderboard lokal | **NYATA lokal** | `src/logic.js` + unit test lulus; leaderboard localStorage |
| Event ronde | **STUB** acak lokal (`crypto.getRandomValues`) | Badge UI "VRF: STUB LOKAL"; bentuk async meniru callback |
| Flip/skor on-chain di ER | **STUB** (`ErGameClient` melempar error) | Belum ada program ter-deploy, belum ada wallet |
| Program Anchor | **SCAFFOLD** `program/lib.rs.scaffold` | Belum dikompilasi; toolchain belum terpasang di host ini |

Tidak ada yang dipalsukan: UI menampilkan badge LIVE/STUB/SIMULASI apa adanya.

## Arsitektur target

```
Browser (game ini)
  ├─ harga live: Coinbase/Kraken/CoinGecko (display) ──┐
  ├─ wallet devnet (Phantom devnet / keypair lokal)    │
  └─ Anchor client                                     │
       ├─ base layer devnet (api.devnet.solana.com)    │
       │    initialize_round, delegate_round           │
       └─ ER devnet-as (devnet-as.magicblock.app)      │
            request_event ──CPI──> VRF program         │
            callback_event <── randomness [u8;32]      │
            flip (gasless, skipPreflight)              │
            settle_and_undelegate ──commit──> base     │
Program Anchor play-the-market (PDA PlayerRound)       │
  └─ harga acuan settle: oracle on-chain (MagicBlock Pricing Oracle/Pyth) <─┘
     BUKAN harga kiriman klien (celah cheat #1)
```

Konstanta resmi (docs.magicblock.gg, dibaca 14 Des 2026) ada di
`src/magicblock/config.js`: Delegation Program
`DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh`, validator devnet Asia
`MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57` (EU/US/TEE juga tercatat),
antrian VRF `DEFAULT_QUEUE` (base) / `DEFAULT_EPHEMERAL_QUEUE` (ER) — di Rust
pakai konstanta SDK, jangan hardcode.

## Cara integrasi tercepat (hasil riset docs + GitHub resmi)

1. **Jangan tulis dari nol.** Clone `magicblock-labs/magicblock-engine-examples`:
   `anchor-counter` = pola ER lengkap (initialize/delegate/increment/commit/
   commitAndUndelegate, makro `#[ephemeral]` menyuntik callback undelegation),
   `roll-dice` = pola VRF lengkap (request → callback). SDK VRF:
   `magicblock-labs/solana-vrf`, crate `ephemeral-vrf-sdk`.
2. **Toolchain versi docs**: Solana 3.1.9, Rust 1.89.0, Anchor 1.0.2,
   Node 24.10.0 (host ini: Node 24.22.1 ada; solana/anchor/cargo **belum ada**
   — instalasi = tugas hari 1, estimasi unduhan besar, mulai pagi).
3. **Pilih validator + versi SDK yang cocok**: devnet-us = validator 2.0,
   region lain 1.1.1. SDK `0.18.x` membaca commit log keduanya; `0.20.x`
   hanya 2.0 → bila pakai devnet-as (terdekat dari Indonesia), pin `0.18.x`.
4. **Klien**: dua koneksi terpisah (base + ER), `skipPreflight: true` untuk
   semua tx ER. Magic Router (`devnet-router.magicblock.app`) bisa merutekan
   otomatis, tapi untuk hackathon dua koneksi eksplisit lebih mudah di-debug.
5. **VRF**: `#[vrf]` di context request, `create_request_randomness_ix` +
   `invoke_signed_vrf`, callback memvalidasi signer identitas VRF, konsumsi
   `randomness[0]` untuk event. Hasil datang async (tx kedua) — UI sudah
   meniru bentuk ini.
6. **Wallet & SOL devnet**: buat keypair devnet khusus hackathon (jangan
   kunci asli/mainnet), isi dari faucet devnet (faucet.solana.com / CLI
   `solana airdrop`); kebutuhan: deploy program (beberapa SOL devnet untuk
   rent program — minta airdrop 2 SOL berulang, faucet ber-rate-limit),
   initialize/delegate per ronde (rent PDA kecil), tx ER gasless,
   request VRF di ER gratis. Siapkan 2 wallet cadangan sebelum hari deploy.
7. Docs juga menawarkan **MagicBlock Dev Skill** untuk AI coding agent
   (pola delegation/VRF/crank) — pasang di hari 1 bila tersedia untuk agen kita.

## Jadwal 15–22 Des 2026

| Tanggal | Target | Bukti selesai |
|---|---|---|
| 15 Des (Sel) | Registrasi Blitz (Luma/build.magicblock.app), instal toolchain, clone examples, jalankan anchor-counter test di devnet, wallet devnet + airdrop | Tx counter ter-delegate di explorer devnet |
| 16 Des (Rab) | Program `play-the-market` dari counter: initialize/delegate/flip/settle tanpa VRF; deploy devnet | Program ID + tx flip di ER |
| 17 Des (Kam) | Sambung frontend: wallet connect devnet, initialize+delegate saat MULAI, flip = tx ER | Main 1 ronde penuh on-chain (event masih stub, ditandai) |
| 18 Des (Jum) | VRF: request_event + callback_event dari roll-dice; badge VRF jadi LIVE | Tx request + callback, event dari randomness |
| 19 Des (Sab) | Harga acuan on-chain untuk settle (oracle), leaderboard PDA, commit skor | Skor settle tidak bisa dimanipulasi klien |
| 20 Des (Min) | Polish: bunyi/animasi, mode demo 15 dtk, halaman cara main, tangani error wallet/RPC | Playtest 10 ronde tanpa macet |
| 21 Des (Sen) | Video demo 60–90 dtk, README + deskripsi submit, deploy frontend publik (statis) | Link demo hidup dari browser bersih |
| 22 Des (Sel) | Submit pagi (jangan mepet 18:00), verifikasi halaman submit | Bukti submit tersimpan |

Buffer: bila ER/VRF macet >1 hari, fallback submit = game lokal ini +
health-check ER + video arsitektur — lemah, hanya untuk tidak kosong.
Prioritas mutlak: satu ronde penuh on-chain (delegate→flip→settle) mengalahkan
fitur tambahan apa pun; VRF kedua; oracle harga ketiga.

## Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Toolchain Anchor/Solana gagal instal / versi tak cocok SDK | Kehilangan hari 1–2 | Mulai instal 15 Des pagi; pin versi docs; contoh resmi dulu sebelum kode sendiri |
| Faucet devnet rate-limit, SOL devnet kurang untuk deploy | Deploy tertunda | Airdrop sejak hari 1, 2–3 wallet cadangan, program sekecil mungkin |
| Harga kiriman klien = cheat | Skor tak kredibel di mata juri | Settle pakai oracle on-chain; sebelum itu, label jujur "harga display" |
| Feed harga publik rate-limit/geo-block (Binance terbukti) | Game macet saat demo | Fallback berlapis Coinbase→Kraken→CoinGecko→simulasi berlabel |
| VRF callback lambat/tidak datang | Ronde menggantung | Timeout UI + event default x1 bertanda; jangan blokir ronde |
| Validator ER devnet down / SDK commit-log mismatch | Commit gagal | Pin SDK 0.18.x + devnet-as; siapkan pindah devnet-us |
| Submit butuh X / akun tertentu | Bertabrakan aturan tuan (tanpa X) | Cek syarat submit hari 1; bila wajib X, lapor tuan sebelum lanjut |
| Payout butuh KYC | Lane batal menurut kriteria tuan | Cek ketentuan payout hari 1 sebelum build jauh (pelajaran lane sebelumnya) |

## Aturan main lane ini

Tanpa bayar, tanpa X, tanpa kunci asli/mainnet. Semua on-chain hanya devnet.
Setiap klaim "live/on-chain" wajib bukti tx/explorer; stub tetap dilabeli stub
sampai bukti itu ada.
