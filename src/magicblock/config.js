// Konstanta MagicBlock — disalin dari docs resmi (docs.magicblock.gg,
// Ephemeral Rollups Quickstart + VRF Technical Details, dibaca 14 Des 2026).
// Endpoint di bawah diuji hidup (getHealth = "ok") dari host ini 14 Des 2026,
// kecuali Magic Router yang menjawab method-not-found untuk getHealth
// (router memang bukan RPC biasa — ia merutekan tx base/ER).

export const MAGICBLOCK = {
  // Program delegasi ER (base layer)
  delegationProgramId: "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh",

  endpoints: {
    solanaDevnet: "https://api.devnet.solana.com",          // getHealth ok
    erDevnetAsia: "https://devnet-as.magicblock.app",       // getHealth ok
    erDevnetUs: "https://devnet-us.magicblock.app",         // getHealth ok, validator 2.0
    erDevnet: "https://devnet.magicblock.app",              // getHealth ok
    magicRouterDevnet: "https://devnet-router.magicblock.app",
    rpcDevnet: "https://rpc.magicblock.app/devnet",         // getHealth ok
  },

  // Validator ER devnet (identitas yang wajib disebut di instruksi delegate)
  erValidatorsDevnet: {
    asia: "MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57",
    eu: "MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e",
    us: "MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd", // validator 2.0
    tee: "MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo",
  },

  // Antrian oracle VRF (sama di mainnet & devnet menurut docs).
  // Di kode Rust JANGAN hardcode — pakai konstanta SDK:
  //   ephemeral_vrf_sdk::consts::{DEFAULT_QUEUE, DEFAULT_EPHEMERAL_QUEUE}
  vrfQueues: {
    baseLayer: "Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh",   // DEFAULT_QUEUE
    ephemeral: "5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc",   // DEFAULT_EPHEMERAL_QUEUE
  },

  // Versi toolchain menurut quickstart docs (14 Des 2026). BELUM terpasang
  // di host ini (solana/anchor/cargo tidak ada di PATH saat scaffold dibuat).
  toolchain: { solana: "3.1.9", rust: "1.89.0", anchor: "1.0.2", node: "24.10.0" },

  // Catatan versi SDK dari quickstart: SDK 0.18.x membaca commit log validator
  // 1.1.1 dan 2.0; SDK 0.20.x hanya 2.0 -> pakai 0.20.x hanya dengan devnet-us.
  sdkNote: "Pin ephemeral-rollups-sdk 0.18.x bila memakai devnet-as/eu; 0.20.x hanya devnet-us.",
};
