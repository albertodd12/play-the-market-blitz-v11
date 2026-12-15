import { Round, pnlToPoints } from "./logic.js";
import { PriceFeed } from "./price-feed.js";
import { requestRoundEvent } from "./magicblock/vrf-client.js";
import { checkErHealth } from "./magicblock/er-client.js";

const $ = (id) => document.getElementById(id);
const feed = new PriceFeed({ intervalMs: 2000 });
const history = [];           // {t, price} untuk chart, selalu jalan
let round = null;
let roundEndsAt = 0;
let roundDurationMs = 60000;
let lastPrice = null;
let raf = null;

const LB_KEY = "play-the-market-leaderboard-v1";
const loadLb = () => { try { return JSON.parse(localStorage.getItem(LB_KEY)) || []; } catch { return []; } };
function saveLb(entry) {
  const lb = [...loadLb(), entry].sort((a, b) => b.points - a.points).slice(0, 10);
  localStorage.setItem(LB_KEY, JSON.stringify(lb));
  renderLb();
}
function renderLb() {
  const lb = loadLb();
  $("leaderboard").innerHTML = lb.length
    ? lb.map((e) => `<li><b>${escapeHtml(e.name)}</b> — ${e.points.toLocaleString()} poin
        <span class="src">(${e.result}, ${e.duration}s, ${escapeHtml(e.event)})</span></li>`).join("")
    : `<li class="empty">Belum ada ronde selesai. Jadilah yang pertama.</li>`;
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function posLabel(dir) {
  return dir > 0 ? ["LONG", "long"] : dir < 0 ? ["SHORT", "short"] : ["FLAT", "flat"];
}
function setPos(el, dir) { const [t, c] = posLabel(dir); el.textContent = t; el.className = `pos ${c}`; }

function drawChart() {
  const cv = $("chart"), ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const pts = history.slice(-90);
  if (pts.length < 2) return;
  const prices = pts.map((p) => p.price);
  let min = Math.min(...prices), max = Math.max(...prices);
  if (max - min < 0.01) { max += 0.005; min -= 0.005; }
  const pad = (max - min) * 0.15; min -= pad; max += pad;
  const x = (i) => (i / (pts.length - 1)) * (W - 16) + 8;
  const y = (p) => H - 12 - ((p - min) / (max - min)) * (H - 24);
  // garis harga awal ronde
  if (round) {
    ctx.strokeStyle = "#f59e0b"; ctx.setLineDash([6, 5]); ctx.beginPath();
    ctx.moveTo(0, y(round.startPrice)); ctx.lineTo(W, y(round.startPrice)); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = prices.at(-1) >= prices[0] ? "#22c55e" : "#ef4444";
  ctx.lineWidth = 2.5; ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p.price)) : ctx.moveTo(x(i), y(p.price))));
  ctx.stroke();
  ctx.fillStyle = "#8fa3c4"; ctx.font = "13px system-ui";
  ctx.fillText(`$${max.toFixed(2)}`, 10, 18);
  ctx.fillText(`$${min.toFixed(2)}`, 10, H - 8);
}

function renderScores(price) {
  if (!round) return;
  const m = round.event.multiplier;
  const yp = round.playerPnlPct(price), bp = round.botPnlPct(price);
  $("you-points").textContent = pnlToPoints(yp, m).toLocaleString();
  $("bot-points").textContent = pnlToPoints(bp, m).toLocaleString();
  $("you-pnl").textContent = `PnL ${yp >= 0 ? "+" : ""}${yp.toFixed(3)}% · flip ${round.flips}x`;
  $("bot-pnl").textContent = `PnL ${bp >= 0 ? "+" : ""}${bp.toFixed(3)}% · momentum`;
  setPos($("you-pos"), round.direction);
  setPos($("bot-pos"), round.botDirection);
  for (const [id, dir] of [["btn-long", 1], ["btn-flat", 0], ["btn-short", -1]])
    $(id).classList.toggle("active", round.direction === dir);
}

feed.onTick((price) => {
  const prev = lastPrice;
  lastPrice = price;
  history.push({ t: Date.now(), price });
  if (history.length > 300) history.shift();
  const el = $("price");
  el.textContent = `$${price.toFixed(2)}`;
  el.className = "price " + (prev == null || price === prev ? "" : price > prev ? "up" : "down");
  $("price-src").textContent = feed.simulated
    ? "⚠ Semua feed live gagal — harga SIMULASI"
    : `Live via ${feed.source} · update tiap 2 dtk`;
  const badge = $("badge-price");
  badge.textContent = feed.simulated ? "HARGA: SIMULASI" : `HARGA: LIVE (${feed.source})`;
  badge.className = "badge " + (feed.simulated ? "sim" : "live");
  if (round) { round.tick(price); renderScores(price); }
  drawChart();
});

function setControlsEnabled(on) {
  for (const id of ["btn-long", "btn-flat", "btn-short"]) $(id).disabled = !on;
  $("btn-start").disabled = on;
}

async function startRound() {
  if (lastPrice == null) { $("result").textContent = "Tunggu harga pertama…"; return; }
  setControlsEnabled(false);
  $("btn-start").disabled = true;
  $("result").textContent = "Menarik event ronde…";
  // STUB VRF lokal (lihat vrf-client.js) — bentuk async sama seperti callback asli.
  const { event, source } = await requestRoundEvent();
  $("event-name").textContent = event.name;
  $("event-desc").textContent = `${event.desc} (sumber: ${source}, belum verifiable)`;
  roundDurationMs = Number($("duration").value) * 1000;
  round = new Round(lastPrice, event);
  roundEndsAt = Date.now() + roundDurationMs;
  $("result").textContent = "";
  setControlsEnabled(true);
  renderScores(lastPrice);
  const loop = () => {
    const left = Math.max(0, roundEndsAt - Date.now());
    $("timer").textContent = (left / 1000).toFixed(1);
    $("timer-bar").style.width = `${(left / roundDurationMs) * 100}%`;
    if (left <= 0) return finishRound();
    raf = requestAnimationFrame(loop);
  };
  cancelAnimationFrame(raf);
  loop();
}

function finishRound() {
  const s = round.settle(lastPrice);
  round = null;
  setControlsEnabled(false);
  $("btn-start").disabled = false;
  $("timer").textContent = "0.0";
  $("result").textContent =
    s.result === "WIN" ? `🏆 MENANG ${s.playerPoints.toLocaleString()} vs ${s.botPoints.toLocaleString()}`
    : s.result === "LOSE" ? `Kalah ${s.playerPoints.toLocaleString()} vs ${s.botPoints.toLocaleString()}`
    : `Seri ${s.playerPoints.toLocaleString()}`;
  $("result").style.color = s.result === "WIN" ? "var(--green)" : s.result === "LOSE" ? "var(--red)" : "var(--amber)";
  saveLb({
    name: $("player-name").value.trim() || "anon",
    points: s.playerPoints, result: s.result,
    duration: roundDurationMs / 1000, event: s.event.name, at: new Date().toISOString(),
  });
}

for (const [id, dir] of [["btn-long", 1], ["btn-flat", 0], ["btn-short", -1]])
  $(id).addEventListener("click", () => { if (round && lastPrice) { round.flip(dir, lastPrice); renderScores(lastPrice); } });
addEventListener("keydown", (e) => {
  if (!round || !lastPrice) return;
  const dir = { ArrowUp: 1, ArrowDown: -1, " ": 0 }[e.key];
  if (dir !== undefined) { e.preventDefault(); round.flip(dir, lastPrice); renderScores(lastPrice); }
});
$("btn-start").addEventListener("click", startRound);

renderLb();
feed.start();
// NYATA tapi read-only: buktikan endpoint ER devnet hidup, tanpa wallet/tx.
checkErHealth().then(({ ok, endpoint }) => {
  const b = $("badge-er");
  b.textContent = ok ? `ER DEVNET: HIDUP (${new URL(endpoint).host}) · game masih STUB`
                     : "ER DEVNET: TIDAK TERJANGKAU · game STUB";
  b.className = "badge " + (ok ? "live" : "sim");
});
