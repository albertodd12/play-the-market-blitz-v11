// ============================================================
// STATUS: STUB — BELUM ADA INTEGRASI ON-CHAIN DI FILE INI.
// Yang NYATA di sini hanya: health-check read-only (JSON-RPC getHealth)
// ke endpoint devnet MagicBlock. Tidak ada wallet, tidak ada transaksi,
// tidak ada delegasi akun. Antarmuka di bawah adalah kontrak yang akan
// diisi saat program Anchor kita ter-deploy di devnet (lihat BUILD-PLAN.md).
// ============================================================
import { MAGICBLOCK } from "./config.js";

/** NYATA: cek endpoint ER devnet hidup atau tidak (read-only, tanpa wallet). */
export async function checkErHealth(endpoint = MAGICBLOCK.endpoints.erDevnetAsia) {
  // Jalur utama demo lokal: proxy server.mjs (browser host ini tak bisa egress).
  try {
    const res = await fetch("/api/er-health", { signal: AbortSignal.timeout(6000) });
    if (res.ok) return await res.json();
  } catch { /* lanjut direct */ }
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
      signal: AbortSignal.timeout(5000),
    });
    const json = await res.json();
    return { ok: json?.result === "ok", endpoint, raw: json };
  } catch (err) {
    return { ok: false, endpoint, error: String(err) };
  }
}

/**
 * STUB: klien ER untuk game. Alur nyata yang akan diimplementasikan
 * (pola anchor-counter dari magicblock-engine-examples):
 *   1. initialize  (base layer devnet)  — buat PDA PlayerRound
 *   2. delegate    (base layer)         — PDA -> Delegation Program,
 *                                         validator = erValidatorsDevnet.asia
 *   3. flip/settle (ER, gasless, skipPreflight: true)
 *   4. commitAndUndelegate (ER)         — skor final kembali ke base layer
 * Setiap metode melempar error sampai program ter-deploy, supaya tidak ada
 * jalur kode yang diam-diam berpura-pura on-chain.
 */
export class ErGameClient {
  constructor({ programId = null, wallet = null } = {}) {
    this.programId = programId; // diisi setelah `anchor deploy` devnet
    this.wallet = wallet;       // wallet devnet (SOL devnet, BUKAN mainnet)
    this.connected = false;
  }

  #notReady(op) {
    throw new Error(
      `STUB: ErGameClient.${op} belum terhubung on-chain. ` +
      `Butuh: program Anchor ter-deploy di devnet + wallet devnet ber-SOL. ` +
      `Lihat BUILD-PLAN.md hari 2-3.`
    );
  }

  async initializeRound() { this.#notReady("initializeRound"); }
  async delegateRound() { this.#notReady("delegateRound"); }
  async flipOnEr(_direction) { this.#notReady("flipOnEr"); }
  async settleAndUndelegate() { this.#notReady("settleAndUndelegate"); }
}
