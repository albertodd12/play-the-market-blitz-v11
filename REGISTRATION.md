# Solana Blitz v11 (MagicBlock) — Rute Registrasi

Dicek: 14 Des 2026 ~10:05 WIB (fetch teks halaman publik, BUKAN browser live).
Status: **BELUM terdaftar.** Registrasi butuh klik/form di browser live — subagent tidak bisa melakukannya. Jangan klaim terdaftar sebelum ada bukti konfirmasi (halaman "You're in" / email konfirmasi Luma).

## Ringkasan verdict

| Pertanyaan | Jawaban terverifikasi |
|---|---|
| Gratis? | **Ya.** Tiket Luma "General Admission: 0 usd". Tidak ada entry fee/deposit di halaman publik. |
| Login Luma? | **Tidak perlu akun/sign-in.** Menurut Luma Help resmi: tamu daftar hanya dengan nama + email, tanpa akun Luma/Google. Sign-in hanya diminta bila email yang sama daftar ulang. |
| Login Telegram? | **Ya, untuk builder directory + (kemungkinan) submit** di build.magicblock.app. Halaman /builders: "Log in with Telegram to join the builder directory — that's all it takes." |
| KYC saat daftar? | **Tidak ada indikasi** di kedua halaman publik (Luma + build.magicblock.app). KYC payout tetap belum tertulis — user sudah memutuskan lanjut meski begitu. |
| Deposit/wallet saat daftar? | **Tidak.** Halaman builders: "a wallet is only needed for prizes". Wallet Solana baru relevan saat submit/payout. |
| API publik resmi untuk daftar tanpa browser? | **Tidak ada yang gratis untuk tamu.** Luma API (public-api.luma.com) butuh API key kalender host + langganan Luma Plus berbayar — itu API milik penyelenggara, bukan jalur peserta. Jalur peserta = form Luma di browser. |

## Event

- Nama: Solana Blitz v11 — tema "Play the Market: Entertainment Finance"
- Kickoff livestream: Selasa 15 Des 2026 18:00 SGT = **17:00 WIB** (10:00 UTC)
- Periode: 15 Des 2026 17:00 WIB s.d. **22 Des 2026 17:00 WIB** (online)
- Hadiah: 1st $500 USDC, 2nd $250, 3rd $150, Wizardio's Choice $100 (total $1.000 USDC)
- Syarat build: pakai MagicBlock stack (Ephemeral Rollups, VRF, privacy, zero-fee tx). Boleh double-submit dari CoinGecko Long Tail bila fit tema + pakai MagicBlock.

## Rute 1 — Registrasi event (Luma) [WAJIB, langkah pertama]

URL: https://luma.com/9psgd8hp

Field terverifikasi (standar Luma, dari Luma Help resmi):
- **Name** (wajib) → isi: `Albertod`
- **Email** (wajib) → isi: `transformerr003@gmail.com`

Catatan jujur: fetch teks tidak menampilkan pertanyaan kustom khusus event ini (bila penyelenggara menambahkannya, mis. Telegram handle / X / GitHub / role / terms checkbox, field itu hanya terlihat di form browser live). Parent/user harus membaca form apa adanya saat mengisi; bila muncul field KYC, deposit, pembayaran, atau wajib X — **STOP, jangan submit, laporkan dulu** (di luar yang terverifikasi di sini).

Langkah persis untuk browser live (parent) / user:
1. Buka https://luma.com/9psgd8hp
2. Klik tombol Register / Request to Join (label persis tergantung status approval event — belum terverifikasi apakah auto-approve atau require-approval).
3. Isi Name `Albertod`, Email `transformerr003@gmail.com`. Jawab pertanyaan kustom bila ada (siapkan: Telegram handle, GitHub albertod12-ops, role engineering/founder, country Indonesia).
4. Submit form. Simpan bukti: screenshot status (Going/Pending approval) + email konfirmasi yang masuk ke transformerr003@gmail.com.
5. Bila status Pending approval: tunggu email approval; jangan daftar ulang dengan email lain (Luma akan minta sign-in).

## Rute 2 — Builder directory (build.magicblock.app) [perlu Telegram]

URL: https://build.magicblock.app/builders (dari link "builder directory" di Luma)

- Login: **Telegram saja** (tombol "Log in with Telegram"). Perlu akun Telegram user + konfirmasi login di aplikasi Telegram (kode/approve) — ini langkah yang hanya bisa dilakukan user/parent dengan akses Telegram user.
- Field profil terverifikasi dari halaman publik:
  - **Role(s)** (multi-select; dari sumber sekunder: founder, engineering, ops, product, community)
  - **Proof-of-work link** (siapkan link GitHub albertod12-ops atau repo project)
  - **Country** → Indonesia
- Manfaat: masuk direktori, unlock Telegram Builders group (engineer MagicBlock aktif selama minggu hackathon), cari teammate.
- Wallet: hanya untuk hadiah, bukan untuk daftar.

## Rute 3 — Submit project (nanti, saat event jalan)

URL dari Luma: https://build.magicblock.app/?stage=blitz#submit
URL yang dicek: https://build.magicblock.app/?event=18&stage=blitz

Status saat dicek 14 Des 2026: halaman menampilkan **"No open events to submit to right now"** — form submit belum terbuka (wajar, kickoff 15 Des). Field submit persis (GitHub/demo/wallet/dll) belum bisa diverifikasi sampai form terbuka; cek ulang setelah kickoff 15 Des 17:00 WIB. Deadline submit: sebelum 22 Des 2026 17:00 WIB.

## Data yang dibutuhkan parent/user untuk eksekusi

1. Browser live untuk form Luma (nama + email sudah siap di atas).
2. Akun Telegram user + approve login Telegram untuk builder directory/submit.
3. Proof-of-work link (GitHub) + role + country Indonesia untuk profil builder.
4. Wallet Solana untuk payout bila menang (belum perlu saat daftar; KYC payout belum tertulis — risiko diterima user).

## Sumber

- Luma event: https://luma.com/9psgd8hp (fetch 14 Des 2026 03:02 UTC) — General Admission 0 usd, jadwal, hadiah, link builder directory + submit.
- MagicBlock Build: https://build.magicblock.app/?event=18&stage=blitz (fetch 03:00 UTC) — "No open events to submit to right now".
- MagicBlock Builders: https://build.magicblock.app/builders — login Telegram, field role/proof-of-work/country, wallet hanya untuk hadiah.
- Luma Help: https://help.luma.com/p/event-registration-process — nama+email wajib, tanpa akun/sign-in.
- Luma API: butuh API key kalender + Luma Plus (berbayar) — bukan jalur registrasi peserta gratis.
