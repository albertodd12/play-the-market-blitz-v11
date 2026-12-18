import { Round, pnlToPoints } from "./logic.js";
import { PriceFeed } from "./price-feed.js";
import { requestRoundEvent } from "./magicblock/vrf-client.js";
import { checkErHealth } from "./magicblock/er-client.js";
import { OnChainClient } from "./magicblock/onchain-client.js";

const $ = (id) => document.getElementById(id);
const feed = new PriceFeed({ intervalMs: 2000 });
const history = [];           // {t, price} untuk chart, selalu jalan
let round = null;
let roundEndsAt = 0;
let roundDurationMs = 60000;
let lastPrice = null;
let raf = null;
// On-chain mode state (devnet). chain=null in local mode.
let chain = null;
let chainRoundId = null;
const chainStatus = (msg) => { $("chain-status").textContent = msg; };
const MULT_EVENT = { 10: ["Pasar Tenang", 1], 15: ["Turbo Round", 1.5], 20: ["Volatilitas x2", 2], 30: ["High Risk", 3] };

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
  if ($("mode").value === "onchain") return startRoundOnChain();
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

/**
 * On-chain round (devnet): initialize -> delegate -> request_event (VRF in
 * ER) -> poll multiplier -> flips as ER txs -> settle_and_undelegate ->
 * record_result. Local Round mirrors display scoring vs the bot.
 * Honest label: program not deployed yet, so the first tx will fail with a
 * clear status until deploy lands — nothing is faked.
 */
async function startRoundOnChain() {
  if (!chain?.player) { chainStatus("Connect wallet Phantom (Devnet) dulu."); return; }
  setControlsEnabled(false);
  $("btn-start").disabled = true;
  chainRoundId = Math.floor(Date.now() / 1000);
  try {
    chainStatus("Cek program ter-deploy di devnet…");
    if (!(await chain.programDeployed())) {
      chainStatus("Program belum ter-deploy di devnet (0 SOL devnet) — mode on-chain belum bisa jalan. Main mode lokal dulu.");
      $("btn-start").disabled = false;
      return;
    }
    chainStatus("Tx initialize_round (base)… setujui di Phantom");
    chainStatus(`initialize: ${await chain.initializeRound(chainRoundId)}`);
    chainStatus("Tx delegate_round ke ER (base)…");
    chainStatus(`delegate: ${await chain.delegateRound(chainRoundId)}`);
    chainStatus("Tx request_event VRF (ER)…");
    chainStatus(`request_event: ${await chain.requestEvent(chainRoundId)}`);
    // Poll ER for the VRF callback (multiplier), up to ~20s.
    let mult = 10, resolved = false;
    for (let i = 0; i < 40 && !resolved; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const st = await chain.fetchRound(chainRoundId).catch(() => null);
      if (st?.eventResolved) { mult = st.eventMultiplierX10; resolved = true; }
    }
    const [name, m] = MULT_EVENT[mult] || MULT_EVENT[10];
    $("event-name").textContent = name;
    $("event-desc").textContent = resolved
      ? `Multiplier x${m} dari VRF MagicBlock on-chain (callback ER).`
      : "VRF callback belum mendarat — ronde jalan x1, multiplier menyusul on-chain.";
    $("badge-vrf").textContent = "VRF: ON-CHAIN (ER)";
    $("badge-vrf").className = "badge live";
    roundDurationMs = Number($("duration").value) * 1000;
    round = new Round(lastPrice, { id: "onchain", name, desc: "", multiplier: m });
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
  } catch (err) {
    chainStatus(`On-chain gagal: ${err.message || err}`);
    $("btn-start").disabled = false;
  }
}

async function flipOnChain(dir) {
  if (!chain?.player || chainRoundId == null) return;
  try {
    const oracle = await chain.oracleStatus().catch(() => null);
    if (oracle && oracle.ageSec > 60)
      chainStatus(`Oracle Pyth umur ${oracle.ageSec}dtk (>60) — flip mungkin ditolak program (stale), tetap dikirim…`);
    const sig = await chain.flip(chainRoundId, dir);
    chainStatus(`flip ${dir} tx ER: ${sig}`);
  } catch (err) {
    chainStatus(`flip on-chain gagal: ${err.message || err}`);
  }
}

async function settleOnChain() {
  if (!chain?.player || chainRoundId == null) return;
  try {
    chainStatus("Tx settle_and_undelegate (ER)…");
    chainStatus(`settle: ${await chain.settle(chainRoundId)}`);
    await new Promise((r) => setTimeout(r, 3000)); // commit ke base
    chainStatus("Tx record_result (base, leaderboard PDA)…");
    chainStatus(`record: ${await chain.recordResult(chainRoundId)}`);
    const stats = await chain.fetchStats().catch(() => null);
    if (stats) chainStatus(
      `Leaderboard on-chain: ${stats.rounds} ronde, total ${stats.totalPoints} poin, terbaik ${stats.bestPoints}.`);
  } catch (err) {
    chainStatus(`settle/record on-chain gagal: ${err.message || err}`);
  } finally {
    chainRoundId = null;
  }
}

function finishRound() {
  const wasOnChain = chainRoundId != null;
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
  if (wasOnChain) settleOnChain();
}

for (const [id, dir] of [["btn-long", 1], ["btn-flat", 0], ["btn-short", -1]])
  $(id).addEventListener("click", () => {
    if (round && lastPrice) { round.flip(dir, lastPrice); renderScores(lastPrice); if (chainRoundId != null) flipOnChain(dir); }
  });
addEventListener("keydown", (e) => {
  if (!round || !lastPrice) return;
  const dir = { ArrowUp: 1, ArrowDown: -1, " ": 0 }[e.key];
  if (dir !== undefined) {
    e.preventDefault(); round.flip(dir, lastPrice); renderScores(lastPrice);
    if (chainRoundId != null) flipOnChain(dir);
  }
});
$("btn-start").addEventListener("click", startRound);
$("mode").addEventListener("change", () => {
  $("btn-wallet").hidden = $("mode").value !== "onchain";
});
$("btn-wallet").addEventListener("click", async () => {
  try {
    chain = new OnChainClient();
    const addr = await chain.connectWallet();
    const deployed = await chain.programDeployed().catch(() => false);
    $("badge-chain").textContent = `ON-CHAIN: ${addr.slice(0, 4)}…${addr.slice(-4)} (devnet)`;
    $("badge-chain").className = "badge live";
    chainStatus(deployed
      ? "Wallet connect, program ter-deploy. Siap ronde on-chain."
      : "Wallet connect. Program belum ter-deploy di devnet — ronde on-chain menunggu deploy.");
  } catch (err) {
    chainStatus(`Connect gagal: ${err.message || err}`);
  }
});

renderLb();
feed.start();
// NYATA tapi read-only: buktikan endpoint ER devnet hidup, tanpa wallet/tx.
checkErHealth().then(({ ok, endpoint }) => {
  const b = $("badge-er");
  b.textContent = ok ? `ER DEVNET: HIDUP (${new URL(endpoint).host}) · game masih STUB`
                     : "ER DEVNET: TIDAK TERJANGKAU · game STUB";
  b.className = "badge " + (ok ? "live" : "sim");
});
