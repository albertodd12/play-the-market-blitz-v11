// Pure game logic — no DOM, no network. Unit-tested in test/logic.test.mjs.
//
// Mechanic (satu mekanik inti): dalam satu ronde, pemain memegang posisi
// LONG / SHORT / FLAT terhadap harga live. PnL terakumulasi dari pergerakan
// harga sejak posisi dibuka. Skor akhir = PnL% pemain dikonversi ke poin,
// dibandingkan dengan Ghost Bot (strategi momentum sederhana).

export const EVENTS = [
  { id: "calm",     name: "Pasar Tenang",   desc: "Skor normal x1.",            multiplier: 1 },
  { id: "volatile", name: "Volatilitas x2", desc: "Poin akhir digandakan.",     multiplier: 2 },
  { id: "turbo",    name: "Turbo Round",    desc: "Poin akhir x1.5.",           multiplier: 1.5 },
  { id: "risky",    name: "High Risk",      desc: "Poin akhir x3, bot ikut x3.", multiplier: 3 },
];

/** PnL persen satu posisi: direction +1 long, -1 short, 0 flat. */
export function positionPnlPct(direction, entryPrice, currentPrice) {
  if (!direction || !entryPrice || !currentPrice) return 0;
  return direction * ((currentPrice - entryPrice) / entryPrice) * 100;
}

/** Konversi PnL% ke poin. 1% gerak harga = 1000 poin (sebelum multiplier). */
export function pnlToPoints(pnlPct, multiplier = 1) {
  return Math.round(pnlPct * 1000 * multiplier);
}

/**
 * State satu ronde. Dipakai app.js; di sini murni agar bisa dites.
 * flip(direction, price) menutup posisi lama (mengunci PnL) lalu membuka baru.
 */
export class Round {
  constructor(startPrice, event = EVENTS[0]) {
    this.startPrice = startPrice;
    this.event = event;
    this.direction = 0;          // pemain mulai FLAT
    this.entryPrice = startPrice;
    this.lockedPnlPct = 0;       // PnL yang sudah dikunci dari flip sebelumnya
    this.flips = 0;
    // Ghost Bot: momentum — ikut arah gerak 5 tick terakhir, dicek tiap tick.
    this.botDirection = 0;
    this.botEntryPrice = startPrice;
    this.botLockedPnlPct = 0;
    this.priceHistory = [startPrice];
  }

  flip(direction, price) {
    if (direction === this.direction) return;
    this.lockedPnlPct += positionPnlPct(this.direction, this.entryPrice, price);
    this.direction = direction;
    this.entryPrice = price;
    this.flips += 1;
  }

  tick(price) {
    this.priceHistory.push(price);
    const lookback = this.priceHistory[Math.max(0, this.priceHistory.length - 6)];
    const botWants = price > lookback ? 1 : price < lookback ? -1 : this.botDirection;
    if (botWants !== this.botDirection) {
      this.botLockedPnlPct += positionPnlPct(this.botDirection, this.botEntryPrice, price);
      this.botDirection = botWants;
      this.botEntryPrice = price;
    }
  }

  playerPnlPct(price) {
    return this.lockedPnlPct + positionPnlPct(this.direction, this.entryPrice, price);
  }

  botPnlPct(price) {
    return this.botLockedPnlPct + positionPnlPct(this.botDirection, this.botEntryPrice, price);
  }

  settle(price) {
    const playerPnl = this.playerPnlPct(price);
    const botPnl = this.botPnlPct(price);
    const m = this.event.multiplier;
    const playerPoints = pnlToPoints(playerPnl, m);
    const botPoints = pnlToPoints(botPnl, m);
    return {
      playerPnlPct: playerPnl,
      botPnlPct: botPnl,
      playerPoints,
      botPoints,
      flips: this.flips,
      event: this.event,
      result: playerPoints > botPoints ? "WIN" : playerPoints < botPoints ? "LOSE" : "DRAW",
    };
  }
}

/** Pilih event dari byte acak 0-255. Di versi on-chain byte ini datang dari
 *  callback VRF MagicBlock (lihat src/magicblock/vrf-client.js). */
export function eventFromRandomByte(byte) {
  // Bobot: calm 40%, volatile 30%, turbo 20%, risky 10%
  const r = byte / 256;
  if (r < 0.4) return EVENTS[0];
  if (r < 0.7) return EVENTS[1];
  if (r < 0.9) return EVENTS[2];
  return EVENTS[3];
}
