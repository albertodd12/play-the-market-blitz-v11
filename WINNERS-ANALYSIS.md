# Solana Blitz — Analisis Pemenang v8/v9/v10 untuk v11 Play the Market

Tanggal riset: 14 Des 2026. Batasan dipatuhi: tanpa akun/posting X, tanpa bayar.
Sumber: halaman resmi MagicBlock Build + Luma, repo GitHub proyek, Solana Compass,
dan sumber publik lain yang ditautkan di bawah. Pengumuman pemenang Blitz secara
historis diposting MagicBlock di X; sesuai batasan, thread itu tidak dibuka —
konsekuensinya beberapa peringkat hanya bisa diverifikasi dari klaim builder +
sumber sekunder, dan itu ditandai eksplisit per baris.

## 0. Koreksi penting atas gate file (baca dulu)

Gate menyebut pemenang v10: **PNL Royale, Mid-Rip, ripStokx**. Hasil verifikasi:

| Klaim gate | Status verifikasi publik | Bukti |
|---|---|---|
| PNL Royale ada, dibangun di v10 | **Terkonfirmasi sebagian** | Cuplikan hasil pencarian dari mirror publik akun resmi MagicBlock: "What if perp trading was a battle royale game? @pnlroyale makes it real: buy in with USDC, everyone trades the same pair, last traders standing split the pot — Built during Blitz v10, live on Solana mainnet". Peringkat persisnya tidak terverifikasi dari sumber non-X. |
| Mid-Rip pemenang v10 | **Tidak ditemukan** | Pencarian exact-match `"Mid-Rip" MagicBlock` dan `"Mid Rip" trading game Solana` nihil hasil relevan. |
| ripStokx pemenang v10 | **Tidak ditemukan** | Pencarian exact-match `"ripStokx"` nihil. Yang ada produk lain bernama StockRip (pack tokenized stock, Robinhood Chain — bukan Blitz). |
| (tidak ada di gate) **BlowUp juara 2 v10** | **Terkonfirmasi** | Profil GitHub co-builder: "BLOWUP placed 2nd out of 102 projects at MagicBlock's Solana Blitz v10" + repo proyeknya sendiri menyatakan "Built for MagicBlock Solana Blitz V10", ER + VRF, lengkap dengan tautan explorer per tahap match. |

Kesimpulan: daftar gate **tidak bisa diperlakukan sebagai top-3 v10**. Jika PNL
Royale juara 1 dan BlowUp juara 2 (terverifikasi), maka Mid-Rip/ripStokx paling
banter adalah juara 3 + Wizardio's Choice — atau nama yang salah transkrip dari
direktori builder. Jangan bangun strategi di atas dua nama yang tak terverifikasi
itu; yang aman disimpulkan dari namanya saja: tema "rip" (buka pack) sudah
dipakai peserta v10, jadi pack-ripping bukan wilayah kosong.

## 1. Konteks v11 (terverifikasi)

- Tema **Play the Market: Entertainment Finance**, 15–22 Des 2026, online,
  gratis (Luma: General Admission 0 USD; jendela 15 Des 18:00 +08:00 s/d
  22 Des 18:00 +08:00 = 17:00 WIB).
- Hadiah 1.000 USDC: 500 / 250 / 150 + Wizardio's Choice 100.
- Halaman resmi: https://build.magicblock.app/?event=18&stage=blitz
  (saat dicek 14 Des: "No open events to submit to right now" — submit dibuka
  saat event mulai).
- Definisi Entertainment Finance dari Luma v10 (tema sama): "apps where you
  trade, collect, compete and win assets you actually own, with game mechanics
  on top", contoh yang disebut penyelenggara: trading game (BananaZone),
  skill game berhadiah nyata (Slimecoin), pack koleksi (Jungle Fun). Stack
  yang didorong: zero-fee tx, VRF, privacy, fully onchain.
- Skala kompetisi membesar cepat: v8 36 proyek → v9 55 → v10 **102 proyek**
  (57% lebih banyak dari edisi mana pun sebelumnya). Base rate hadiah di v10:
  4/102 ≈ **3,9%**. Asumsikan v11 di kisaran 80–120 entri.

## 2. Pemenang per edisi: mekanik, stack, kenapa menang

### v8 (4–11 Sep 2026, 36 app, 11 negara)
Sumber sekunder (Solana Compass): pemenang termasuk **Herd, Ultra Pong,
Alerith**. Peringkat persis dan detail mekanik ketiganya tidak ditemukan di
sumber publik non-X — jangan mengarangnya. Yang bisa disimpulkan:
- Alerith adalah 3D fantasy MMORPG dengan playtest aktif (sumber lain: RPC Fast
  Frontier sidetrack) — proyek yang sudah matang sebelum Blitz, bukan dibangun
  dari nol dalam seminggu. Pola: **proyek matang + integrasi ER** bisa menang
  atas MVP seminggu.
- Ultra Pong = arcade pong; Herd = nama menyiratkan mekanik kerumunan/sosial.
  Keduanya game real-time murni — di v8 tema belum Entertainment Finance,
  hadiah untuk proyek ER/Private ER.
- Luma v8: "Prizes go to projects using Ephemeral Rollups or Private ERs".

### v9 (5–12 Okt 2026, 55 proyek, 21 negara)
- **Juara 1: Battle Cities** (terverifikasi: listing Seeker dApp Store
  "1st Place – MagicBlock Solana Blitz V9" + Solana Compass menyebutnya tank
  game yang dipromosikan MagicBlock). Mekanik: 3D tank battler ala Battle City
  klasik — hancurkan maze bata, lindungi base, mines/turrets/drones, siklus
  kompetitif 30 menit, reward top-10, shop SKR, live di Solana Seeker +
  web. Stack: MagicBlock (VRF untuk devnet disebut builder), kemudian juga
  juara 4 RadiantsDAO CLOCK IN ($15K) — lagi-lagi proyek yang terus hidup
  setelah Blitz, bukan demo sekali pakai.
- Juara 2/3/Wizardio v9: tidak terverifikasi dari sumber non-X.
- Luma v9 sama: hadiah untuk ER/Private ER.

### v10 (20–27 Nov 2026, 102 proyek, tema Entertainment Finance)
- **PNL Royale** (peringkat tak terverifikasi non-X; diduga kuat juara 1):
  perp trading sebagai battle royale — buy-in USDC, semua trade pair yang
  sama, trader terakhir yang bertahan membagi pot. **Live di Solana mainnet**
  (bukan devnet). Ini sinyal terkuat soal selera juri: uang nyata, mainnet,
  satu kalimat yang langsung paham.
- **Juara 2: BlowUp** (terverifikasi penuh dari repo): party game 6 pemain,
  satu bom, fuse acak — tag/lempar bom ke pemain lain, yang memegang saat
  meledak tereliminasi. Stack persis yang ingin dilihat juri:
  - Match di **Ephemeral Rollup**, **VRF** memilih holder pertama + panjang
    fuse (contoh log: fuse 9.716 ms, bisa diverifikasi ulang dari callback).
  - Input posisi s/d 10 Hz divalidasi di rollup (session authority, sequence,
    bounds, kepemilikan bom, jarak transfer); **session key** per match.
  - Settlement: commit + undelegate, hasil tercatat di Solana, tautan
    explorer untuk tiap tahap (delegasi → VRF → gameplay → undelegasi →
    hasil). Bot fill setelah 8 detik, private room via invite link.
  - Kejujuran teknis di README: latency input median 108 ms / p95 163 ms
    (di atas target), fitur offline diakui offline. Juri menghargai bukti,
    bukan klaim.
  - Pelajaran besar: di tema Entertainment Finance, **party game tanpa
    mekanik trading pun bisa juara 2** — yang dinilai adalah game yang
    benar-benar playable multiplayer + ER/VRF yang terbukti, bukan
    tempelan chart.
- Juara 3 + Wizardio v10: tidak terverifikasi (lihat koreksi gate di atas).

### Pembanding penting: yang TIDAK menang di v10
- **CandleRoyale** (repo publik, dibangun untuk v10, tidak mengklaim hadiah):
  60 detik PvP micro-trading battle royale, 2–6 pemain stake SOL, long/short/
  flat 20× di harga live Pyth, posisi **tersegel di Private ER (TEE)** sampai
  buzzer, vault tetap di Solana, session key, anti-copy-trade, abort/refund,
  tie-split. Secara teknis ini sangat kuat — dan tetap tidak masuk hadiah di
  lapangan 102 proyek. Artinya: **format "60 detik trading battle royale"
  sudah jenuh di v10** (PNL Royale + CandleRoyale + kemungkinan banyak klon
  lain). Mengulang format itu di v11 = bersaing langsung dengan juara
  bertahan.
- Pola yang sama dari v6 (terdokumentasi baik di Solana Compass): juara 2
  Perps Rider (perp sebagai arcade racing, leverage 10–3.000×, Pyth Lazer,
  posisi di ER, crate VRF), juara 3 Hunch (stake-and-climb slice buah, tiap
  slice masuk ER, baris resolve via VRF), Wizardio VeilMarket (prediction
  market privat: bet gasless di ER, stake tersembunyi di Private ER, resolve
  VRF). Dan v7: BlitzMine menang dengan grid mining 5×5 gaya ORE (taruh SOL
  di tile, satu tile menang, pot dibagi) — format yang sudah dikenal pasar.

## 3. Pola juri (sintesis)

Kriteria yang dilaporkan untuk Blitz (v4, dan konsisten sesudahnya):
**creativity, technical depth, dan seberapa jelas proyek menunjukkan hal yang
hanya bisa dilakukan real-time Solana / Ephemeral Rollup**. Feasibility
terbaca dari pemenang: yang menang adalah yang benar-benar jalan.

1. **Satu kalimat yang langsung kebayang.** "Perp trading jadi battle
   royale", "pass the bomb, don't be holding it", "tank battle 3D". Kalau
   pitch butuh paragraf kedua, kalah.
2. **ER/VRF harus load-bearing, bukan stiker.** BlowUp: tanpa ER, input 10 Hz
   + validasi on-chain mustahil; tanpa VRF, fuse bisa dicurangi. CandleRoyale
   juga load-bearing tapi formatnya jenuh — teknis kuat saja tidak cukup.
3. **Playable dalam <1 menit, ada lawan/bot.** Bot fill, private room,
   practice mode. Juri tidak akan menunggu matchmaking kosong.
4. **Bukti, bukan klaim.** Tautan explorer per tahap, angka latency jujur,
   verifier yang bisa dijalankan ulang. Submit = GitHub + demo + bukti
   integrasi ER.
5. **Mainnet / uang nyata adalah pembeda, bukan syarat.** PNL Royale live
   mainnet; BlowUp devnet tetap juara 2. Untuk tim tanpa modal, devnet +
   bukti rapi adalah jalur yang terbukti bisa hadiah.
6. **Proyek yang hidup sesudah Blitz menang berulang** (Battle Cities,
   Alerith, CapturGO v6 yang sudah live di iOS/Android). Feasibility =
   "ini akan tetap ada bulan depan".
7. **Format jenuh dihukum.** Trading-royale, pack-rip/gacha, crash,
   prediction tersegel, mining grid, hot-potato, pong, tank — semua sudah
   punya juara/peserta kuat. Creativity dinilai relatif terhadap lapangan
   edisi ini, bukan terhadap sejarah game.

Catatan biaya stack (Solana Compass, dari docs MagicBlock Okt 2026): tx di
dalam ER gratis; sesi delegasi 0,003 SOL saat undelegate; commit berikutnya
0,001 SOL; VRF di dalam ER gratis (di Solana 0,0005–0,0008 SOL). Untuk game
yang commit sekali di akhir match: ~0,003 SOL/match — devnet gratis, mainnet
murah. Session key menghilangkan popup wallet per aksi.

## 4. Tiga konsep v11 (satu mekanik, playable 1 menit, beda dari pemenang lama)

Yang sengaja dihindari: perp/trading battle royale (PNL Royale, CandleRoyale,
Perps Rider), pack-rip/gacha (Jungle Fun, nama "rip" di gate v10), hot-potato
(BlowUp), tank (Battle Cities), pong (Ultra Pong), mining grid (BlitzMine),
crash/slice-climb (Hunch), prediction tersegel (VeilMarket), claw machine
(peserta v10).

### Konsep A — "Market-Maker Tent" (rekomendasi utama)
- **Pitch satu kalimat:** "Kamu bukan trader, kamu tendanya — geser tenda
  bid/ask-mu mengikuti harga SOL, panen spread dari order flow, jangan sampai
  inventory-mu jebol."
- **Mekanik tunggal:** drag satu tenda (pusat = quote mid, lebar tetap/
  melebar otomatis saat volatilitas naik) di atas chart harga live 60 detik.
  Order flow agen (seed VRF, sama untuk semua pemain di ronde yang sama)
  menabrak sisi bid/ask: tiap fill = +spread, tapi inventory menumpuk dan
  mark-to-market mengikuti harga Pyth. Skor akhir = PnL − penalti inventory.
- **Kenapa beda:** semua pemenang trading adalah *taker* (long/short). Belum
  ada juara yang jadi *maker*. Ini "Play the Market" dari sisi lain meja.
- **ER/VRF load-bearing:** update quote 10 Hz gasless di ER (mustahil di base
  layer 400 ms), VRF menyemai order flow agar adil & bisa diaudit, session
  key, commit skor sekali di akhir. Leaderboard ronde bersama = semua pemain
  menghadapi seed + jalur harga yang sama.
- **Feasibility:** tinggi. Satu canvas, satu program Anchor kecil (state
  ronde + skor), Pyth di ER (sudah dibuktikan CandleRoyale), tanpa custody
  pot untuk MVP (skor/poin dulu; pot opsional belakangan). Solo-playable
  melawan flow, tidak butuh matchmaking.
- **Risiko:** konsep market-making perlu onboarding 5 detik yang sangat
  visual (tenda + koin jatuh di tepi). Mitigasi: tutorial 1 layar, angka
  spread/inventory besar.

### Konsep B — "Liquidity Wall" (arcade order-book)
- **Pitch:** "Order beli/jual jatuh seperti balok — geser dinding likuiditasmu
  untuk menyerapnya sebelum harga jebol."
- **Mekanik tunggal:** gerakkan satu dinding kiri/kanan di dasar layar;
  blok order (ukuran = notional) jatuh dari atas dengan drift mengikuti
  momentum harga live; menyerap blok searah dinding = +fee, blok yang lolos
  menggeser harga dan menggerus modal. 60 detik, skor = modal akhir.
- **Kenapa beda:** order-book depth sebagai arcade fisik; bukan chart
  trading, bukan pack, bukan party-bomb. Visual paling "game" dari ketiganya
  — wilayah yang dimenangkan BlowUp/Battle Cities.
- **ER/VRF:** spawn order dari VRF di ER (fair, teraudit), posisi dinding
  divalidasi on-chain per tick, settlement skor ke Solana.
- **Feasibility:** sedang. Fisika canvas sederhana, tapi tuning kesulitan +
  validasi anti-cheat tick perlu waktu. Tetap solo-playable.
- **Risiko:** bisa terbaca "game arcade tempelan tema market" kalau kaitan
  harga live-nya lemah. Mitigasi: drift + ukuran blok benar-benar dari feed
  Pyth + volatilitas terealisasi, ditampilkan di HUD.

### Konsep C — "Carry or Quit" (timing exit + funding flip)
- **Pitch:** "Satu tombol: keluar. Funding rate membayarmu atau menggerusmu,
  dan tandanya berbalik tanpa peringatan."
- **Mekanik tunggal:** posisi dibuka otomatis di awal (arah diundi VRF);
  selama 60 detik funding mengalir masuk/keluar mengikuti regime yang
  berbalik di waktu acak (VRF, tersegel di Private ER); harga live bergerak;
  satu-satunya keputusanmu adalah kapan menekan EXIT. Garis likuidasi
  merayap mendekat saat funding melawanmu.
- **Kenapa beda:** bukan flip long/short berulang (PNL Royale), bukan
  multiplier crash (Hunch) — ini game *carry/funding*, konsep perp yang
  belum pernah jadi mekanik utama juara Blitz.
- **ER/VRF:** regime funding tersegel Private ER + VRF, akrual per tick di
  ER, exit = satu tx gasless via session key, hasil commit ke Solana.
- **Feasibility:** tertinggi — paling sedikit state, paling cepat jadi.
- **Risiko:** creativity paling rendah dari ketiganya; dekat keluarga
  "tahu kapan berhenti". Cocok sebagai fallback jika waktu mepet, atau
  target Wizardio's Choice.

## 5. Nilai peluang (jujur, bukan inflasi)

Basis: 4 hadiah dari ~102 entri v10 (3,9%); v11 diasumsikan 80–120 entri.
Angka di bawah mengasumsikan demo benar-benar playable, ER/VRF terbukti
dengan tautan explorer, dan video/demo <2 menit — tanpa itu, peluang semua
konsep <2%.

| Konsep | Creativity | Technical depth | Feasibility 7 hari | Peluang hadiah (top-4/Wizardio) | Peluang juara 1 |
|---|---|---|---|---|---|
| A. Market-Maker Tent | Tinggi (sisi maker kosong) | Tinggi (quote 10 Hz + VRF flow + Pyth) | Tinggi | **12–18%** | 3–6% |
| B. Liquidity Wall | Tinggi (visual arcade) | Sedang–tinggi | Sedang | 8–14% | 2–5% |
| C. Carry or Quit | Sedang | Sedang–tinggi (Private ER) | Sangat tinggi | 6–10% | 1–3% |

Rekomendasi: **bangun A**, pinjam pelajaran presentasi BlowUp (bot/flow
selalu ada, bukti explorer per tahap, angka jujur di README), dan siapkan C
sebagai rencana cadangan hanya jika A gagal gate teknis di hari ke-2
(delegasi ER + VRF callback + Pyth terbaca di ER). Jangan bangun dua-duanya
setengah-setengah — lapangan 100+ proyek menghukum demo yang tidak selesai.

Gate teknis hari pertama (sebelum fitur apa pun): program Anchor ter-deploy
devnet, satu akun terdelegasi ke ER dan kembali (commit+undelegate) dengan
tautan explorer, satu VRF callback diterima, satu harga Pyth terbaca di
dalam ER, session key menandatangani aksi tanpa popup. Lima-limanya hijau =
lanjut; satu saja merah setelah hari ke-2 = pivot ke C.

## 6. Sumber

Resmi / penyelenggara:
- MagicBlock Build v11: https://build.magicblock.app/?event=18&stage=blitz
- Luma v10: https://luma.com/hedv5sgh
- Luma v9: https://luma.com/832wilvl
- Luma v8: https://luma.com/j13m2kqc
- Docs ER: https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/ephemeral-rollup

Proyek (repo/listing publik):
- BlowUp (juara 2 v10): https://github.com/luxw-tf/BlowUp-MagicBlock
- Profil co-builder BlowUp: https://@github.com/eshitakundu/eshitakundu
- Battle Cities (juara 1 v9): http://seekertracker.com/dapps/sol.battle.cities
- CandleRoyale (peserta v10, bukan pemenang): https://github.com/Olalolo22/candleroyale
- BlitzMine (v7): https://www.solflare.com/prices/blitzmine/HyZsPArTHUQKPBZZprcyZkc1rvGWsyoaxx8G5jQpgory/

Sekunder:
- Solana Compass — profil MagicBlock (v8: Herd/Ultra Pong/Alerith; v9: 55
  proyek; biaya ER/VRF): https://solanacompass.com/projects/magicblock
- Solana Compass — pemenang v6: https://solanacompass.com/news/magicblock-solana-blitz-v6-41-mobile-apps-three-winners-one-weekend
- Kriteria juri Blitz (dilaporkan v4): https://theagenttimes.com/articles/magicblock-targets-agentic-ai-with-solana-blitz-v4-hackathon-27ab7c46
- Jalur builder Blitz→Forge: https://devrels-dk9.pages.dev/articles/magicblock-builders-review
- Listing v11: https://industrylink.online/funding/solana-blitz-v11-magicblock-online-entertainment-finance-hackathon-15-22-dec-202/

Yang tidak terverifikasi dan tidak dikarang: peringkat persis PNL Royale,
keberadaan Mid-Rip & ripStokx sebagai pemenang, juara 3/Wizardio v10,
juara 2/3/Wizardio v9, peringkat persis Herd/Ultra Pong/Alerith di v8.
Semuanya kemungkinan ada di thread pengumuman X MagicBlock / direktori
builder yang tidak dibuka sesuai batasan tanpa X.
