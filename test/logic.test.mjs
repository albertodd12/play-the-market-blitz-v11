import assert from "node:assert";
import { Round, EVENTS, positionPnlPct, pnlToPoints, eventFromRandomByte } from "../src/logic.js";

// PnL dasar
assert.equal(positionPnlPct(1, 100, 101), 1);        // long +1%
assert.equal(positionPnlPct(-1, 100, 99), 1);        // short saat turun +1%
assert.equal(positionPnlPct(0, 100, 150), 0);        // flat selalu 0
assert.equal(pnlToPoints(1.5, 2), 3000);             // 1.5% x1000 x2

// Ronde: long di 100, flip short di 102 (kunci +2%), selesai di 101 (+~0.98%)
const r = new Round(100, EVENTS[0]);
r.flip(1, 100);
r.flip(-1, 102);
const pnl = r.playerPnlPct(101);
assert.ok(Math.abs(pnl - (2 + (102 - 101) / 102 * 100)) < 1e-9, `pnl=${pnl}`);
assert.equal(r.flips, 2);

// Flip ke arah sama = no-op
r.flip(-1, 101);
assert.equal(r.flips, 2);

// Settle + multiplier event
const r2 = new Round(100, EVENTS[1]); // volatile x2
r2.flip(1, 100);
const s = r2.settle(101);
assert.equal(s.playerPoints, 2000);
assert.ok(["WIN", "LOSE", "DRAW"].includes(s.result));

// Bot momentum: harga naik terus -> bot long dan untung
const r3 = new Round(100, EVENTS[0]);
for (let p = 100; p <= 110; p++) r3.tick(p);
assert.equal(r3.botDirection, 1);
assert.ok(r3.botPnlPct(110) > 0);

// Distribusi event dari byte
assert.equal(eventFromRandomByte(0).id, "calm");
assert.equal(eventFromRandomByte(150).id, "volatile");
assert.equal(eventFromRandomByte(210).id, "turbo");
assert.equal(eventFromRandomByte(250).id, "risky");

console.log("logic.test.mjs: SEMUA LULUS");
