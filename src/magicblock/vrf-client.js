// ============================================================
// STATUS: STUB LOKAL — randomness di sini TIDAK verifiable dan TIDAK
// berasal dari MagicBlock VRF. Ia hanya meniru BENTUK alurnya
// (request -> callback async) supaya game bisa dimainkan sekarang dan
// penyambungan on-chain nanti tinggal mengganti isi requestEvent().
//
// Alur NYATA nanti (pola roll-dice, docs VRF Quickstart):
//   program kita --CPI create_request_randomness_ix--> VRF program
//   (queue: DEFAULT_EPHEMERAL_QUEUE karena PDA ter-delegate ke ER;
//    request VRF di dalam ER gratis menurut docs pricing)
//   oracle menghitung VRF (RFC 9381) -> proof diverifikasi on-chain ->
//   VRF program callback ke instruksi kita dengan randomness [u8; 32],
//   callback wajib memvalidasi signer PDA identitas VRF.
//   Byte pertama randomness -> eventFromRandomByte() di src/logic.js.
// ============================================================
import { eventFromRandomByte } from "../logic.js";

/**
 * Minta event ronde. STUB: byte dari crypto.getRandomValues lokal.
 * Mengembalikan { event, source: "local-stub", verifiable: false } —
 * UI menampilkan badge "VRF: STUB LOKAL" berdasarkan field ini.
 */
export async function requestRoundEvent() {
  // Jeda kecil meniru sifat async callback VRF (hasil TIDAK datang di
  // transaksi yang sama pada versi on-chain).
  await new Promise((r) => setTimeout(r, 350));
  const byte = crypto.getRandomValues(new Uint8Array(1))[0];
  return { event: eventFromRandomByte(byte), byte, source: "local-stub", verifiable: false };
}
