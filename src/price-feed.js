// Price feed NYATA — API publik tanpa kunci, diuji hidup 14 Des 2026 dari host ini:
//   Coinbase spot  : OK   (SOL $57.60 saat uji)
//   Kraken ticker  : OK   (SOL $57.60 saat uji)
//   CoinGecko      : OK   (SOL $57.68 saat uji, rate-limit lebih ketat)
//   Binance        : DIBLOKIR geo dari host ini ("Service unavailable from a
//                    restricted location") — JANGAN jadikan sumber utama.
// Urutan fallback: Coinbase -> Kraken -> CoinGecko -> simulasi (ditandai jelas).

const SOURCES = [
  {
    name: "Coinbase",
    url: "https://api.coinbase.com/v2/prices/SOL-USD/spot",
    parse: (j) => parseFloat(j?.data?.amount),
  },
  {
    name: "Kraken",
    url: "https://api.kraken.com/0/public/Ticker?pair=SOLUSD",
    parse: (j) => parseFloat(j?.result?.SOLUSD?.c?.[0]),
  },
  {
    name: "CoinGecko",
    url: "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd",
    parse: (j) => parseFloat(j?.solana?.usd),
  },
];

export class PriceFeed {
  constructor({ intervalMs = 2000 } = {}) {
    this.intervalMs = intervalMs;
    this.price = null;
    this.source = null;      // nama sumber yang terakhir berhasil
    this.simulated = false;  // true hanya bila SEMUA sumber live gagal
    this.listeners = [];
    this.timer = null;
    this.failStreak = 0;
  }

  onTick(fn) { this.listeners.push(fn); }

  async fetchOnce() {
    // 1) Proxy server lokal (server.mjs /api/price) — jalur utama saat demo
    //    lokal; browser di host ini tidak bisa egress langsung (teruji).
    try {
      const res = await fetch("/api/price", { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const j = await res.json();
        if (Number.isFinite(j?.price) && j.price > 0) {
          this.price = j.price;
          this.source = j.source;
          this.simulated = false;
          this.failStreak = 0;
          return this.price;
        }
      }
    } catch { /* lanjut ke API langsung (hosting statis) */ }
    // 2) API publik langsung dari browser.
    for (const src of SOURCES) {
      try {
        const res = await fetch(src.url, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) continue;
        const price = src.parse(await res.json());
        if (Number.isFinite(price) && price > 0) {
          this.price = price;
          this.source = src.name;
          this.simulated = false;
          this.failStreak = 0;
          return price;
        }
      } catch { /* coba sumber berikutnya */ }
    }
    // Semua sumber live gagal: random walk dari harga terakhir (atau 100).
    // UI WAJIB menampilkan badge SIMULASI saat ini terjadi.
    this.failStreak += 1;
    const base = this.price ?? 100;
    this.price = base * (1 + (Math.random() - 0.5) * 0.002);
    this.source = "Simulasi (offline)";
    this.simulated = true;
    return this.price;
  }

  start() {
    const loop = async () => {
      const price = await this.fetchOnce();
      for (const fn of this.listeners) fn(price, this);
      this.timer = setTimeout(loop, this.intervalMs);
    };
    loop();
  }

  stop() { clearTimeout(this.timer); }
}
