// On-chain client for play-the-market (Solana Blitz v11).
//
// REAL instruction builders for every program instruction, derived from
// program/target/idl/play_the_market.json (discriminators + account order
// copied from the IDL, unit-tested in test/onchain-client.test.mjs).
// Wallet: injected Phantom (window.solana) on devnet. Base-layer txs go to
// api.devnet.solana.com; ER txs go to the MagicBlock ER endpoint with
// skipPreflight (gasless inside the rollup).
//
// HONEST LABEL: the program is not deployed to devnet yet (0 devnet SOL,
// faucet rejects the new GitHub account), so these paths are proven by
// MagicSVM tests + ix-encoding unit tests, NOT by live devnet txs yet.
// The UI says so until a deploy lands.
import { MAGICBLOCK } from "./config.js";

export const PROGRAM_ID = "7NxdM45ogDygecamStEoaTE3xHnD3wCVsosR9jx9iEgx";
// Pyth sponsored SOL/USD PriceUpdateV2 (shard 0). Verified live 18 Dec 2026:
// readable on devnet base AND inside the ER (owner = Pyth receiver,
// feed id = SOL/USD). Sponsor updates roughly every ~55s.
export const PYTH_SOL_USD_DEVNET = "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE";
export const VRF_PROGRAM_ID = "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz";
export const MAGIC_PROGRAM_ID = "Magic11111111111111111111111111111111111111";
export const MAGIC_CONTEXT_ID = "MagicContext1111111111111111111111111111111";
export const SLOT_HASHES_ID = "SysvarS1otHashes111111111111111111111111111";

// Anchor discriminators from the IDL.
export const DISCRIMINATORS = {
  initialize_round: [43, 135, 19, 93, 14, 225, 131, 188],
  delegate_round: [4, 60, 37, 224, 19, 130, 106, 111],
  request_event: [30, 233, 211, 68, 32, 52, 74, 192],
  flip: [24, 243, 78, 161, 192, 246, 102, 103],
  settle_and_undelegate: [169, 143, 70, 235, 249, 1, 119, 52],
  record_result: [208, 243, 63, 218, 63, 116, 76, 80],
};

const u64le = (n) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
  return b;
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

/** Pure ix-data encoders (no web3 dependency, unit-testable in Node). */
export const encodeIxData = {
  initialize_round: (roundId) => concat(Uint8Array.from(DISCRIMINATORS.initialize_round), u64le(roundId)),
  delegate_round: (roundId) => concat(Uint8Array.from(DISCRIMINATORS.delegate_round), u64le(roundId)),
  request_event: (roundId, clientSeed) =>
    concat(Uint8Array.from(DISCRIMINATORS.request_event), u64le(roundId), Uint8Array.of(clientSeed & 0xff)),
  flip: (roundId, direction) =>
    concat(Uint8Array.from(DISCRIMINATORS.flip), u64le(roundId), Uint8Array.of(direction & 0xff)),
  settle_and_undelegate: (roundId) => concat(Uint8Array.from(DISCRIMINATORS.settle_and_undelegate), u64le(roundId)),
  record_result: (roundId) => concat(Uint8Array.from(DISCRIMINATORS.record_result), u64le(roundId)),
};

/** Decode PlayerRound account data (layout from lib.rs, after 8-byte disc). */
export function decodePlayerRound(data) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    roundId: dv.getBigUint64(40, true),
    direction: dv.getInt8(48),
    entryPriceE6: dv.getBigUint64(49, true),
    lockedPnlBps: dv.getBigInt64(57, true),
    flips: dv.getUint32(65, true),
    eventMultiplierX10: dv.getUint16(69, true),
    eventResolved: data[71] !== 0,
    finalPoints: dv.getBigInt64(72, true),
    settled: data[80] !== 0,
    recorded: data[81] !== 0,
  };
}

/** Decode PlayerStats account data. */
export function decodePlayerStats(data) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    rounds: dv.getBigUint64(40, true),
    totalPoints: dv.getBigInt64(48, true),
    bestPoints: dv.getBigInt64(56, true),
  };
}

/** Parse a Pyth PriceUpdateV2 account: USD price + publish age seconds. */
export function decodePythPrice(data, nowSec = Math.floor(Date.now() / 1000)) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const price = dv.getBigInt64(73, true);
  const conf = dv.getBigUint64(81, true);
  const exponent = dv.getInt32(89, true);
  const publishTime = Number(dv.getBigInt64(93, true));
  return {
    priceUsd: Number(price) * 10 ** exponent,
    confUsd: Number(conf) * 10 ** exponent,
    publishTime,
    ageSec: nowSec - publishTime,
  };
}

const W3 = () => {
  const w = globalThis.solanaWeb3;
  if (!w) throw new Error("solana-web3 bundle belum dimuat (src/vendor/solana-web3.iife.js)");
  return w;
};

export class OnChainClient {
  constructor({ erEndpoint = MAGICBLOCK.endpoints.erDevnetAsia } = {}) {
    const { Connection, PublicKey } = W3();
    this.programId = new PublicKey(PROGRAM_ID);
    this.base = new Connection(MAGICBLOCK.endpoints.solanaDevnet, "confirmed");
    this.er = new Connection(erEndpoint, "confirmed");
    this.wallet = null;      // injected provider (Phantom)
    this.player = null;      // PublicKey
  }

  async connectWallet() {
    const provider = globalThis.solana;
    if (!provider?.isPhantom) throw new Error("Phantom tidak ditemukan — pasang Phantom lalu set network ke Devnet.");
    const res = await provider.connect();
    this.wallet = provider;
    this.player = res.publicKey;
    return this.player.toBase58();
  }

  roundPda(roundId) {
    const { PublicKey } = W3();
    return PublicKey.findProgramAddressSync(
      [new TextEncoder().encode("round"), this.player.toBuffer(), u64le(roundId)],
      this.programId,
    )[0];
  }

  statsPda() {
    const { PublicKey } = W3();
    return PublicKey.findProgramAddressSync(
      [new TextEncoder().encode("stats"), this.player.toBuffer()],
      this.programId,
    )[0];
  }

  #ix(name, roundId, keys, extra) {
    const { TransactionInstruction } = W3();
    return new TransactionInstruction({
      programId: this.programId,
      keys,
      data: Buffer.from(encodeIxData[name](roundId, extra)),
    });
  }

  /** Build (not send) every instruction — used by UI and tests alike. */
  buildInstructions(roundId) {
    const { PublicKey, SystemProgram } = W3();
    const pk = (s) => new PublicKey(s);
    const round = this.roundPda(roundId);
    const stats = this.statsPda();
    const player = this.player;
    const delegation = pk(MAGICBLOCK.delegationProgramId);
    // Delegation PDAs (seeds per IDL): buffer/delegation_record/delegation_metadata
    // under the delegation program, keyed by the round PDA.
    const delPda = (seed, prog = delegation) =>
      PublicKey.findProgramAddressSync([new TextEncoder().encode(seed), round.toBuffer()], prog)[0];
    const programIdentity = PublicKey.findProgramAddressSync(
      [new TextEncoder().encode("identity")], this.programId)[0];
    const meta = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
    return {
      round, stats,
      initialize_round: this.#ix("initialize_round", roundId, [
        meta(round, false, true), meta(player, true, true), meta(SystemProgram.programId, false, false),
      ]),
      delegate_round: this.#ix("delegate_round", roundId, [
        meta(player, true, false),
        meta(delPda("buffer", this.programId), false, true),
        meta(delPda("delegation"), false, true),
        meta(delPda("delegation-metadata"), false, true),
        meta(round, false, true),
        meta(this.programId, false, false),
        meta(delegation, false, false),
        meta(SystemProgram.programId, false, false),
        // remaining account: ER validator identity (asia)
        meta(pk(MAGICBLOCK.erValidatorsDevnet.asia), false, false),
      ]),
      request_event: this.#ix("request_event", roundId, [
        meta(player, true, true),
        meta(round, false, false),
        meta(pk(MAGICBLOCK.vrfQueues.ephemeral), false, true),
        meta(programIdentity, false, false),
        meta(pk(VRF_PROGRAM_ID), false, false),
        meta(pk(SLOT_HASHES_ID), false, false),
        meta(SystemProgram.programId, false, false),
      ], crypto.getRandomValues(new Uint8Array(1))[0]),
      flip: (direction) => this.#ix("flip", roundId, [
        meta(round, false, true), meta(player, true, false), meta(pk(PYTH_SOL_USD_DEVNET), false, false),
      ], direction),
      settle_and_undelegate: this.#ix("settle_and_undelegate", roundId, [
        meta(player, true, true), meta(round, false, true),
        meta(pk(PYTH_SOL_USD_DEVNET), false, false),
        meta(pk(MAGIC_PROGRAM_ID), false, false), meta(pk(MAGIC_CONTEXT_ID), false, true),
      ]),
      record_result: this.#ix("record_result", roundId, [
        meta(round, false, true), meta(stats, false, true),
        meta(player, true, true), meta(SystemProgram.programId, false, false),
      ]),
    };
  }

  async #send(connection, ix, { skipPreflight = false } = {}) {
    const { Transaction } = W3();
    const tx = new Transaction().add(ix);
    tx.feePayer = this.player;
    tx.recentBlockhash = (await connection.getLatestBlockhash("confirmed")).blockhash;
    const { signature } = await this.wallet.signAndSendTransaction(tx, { skipPreflight });
    return signature;
  }

  /** Full on-chain round lifecycle. Each step returns its tx signature. */
  async initializeRound(roundId) {
    return this.#send(this.base, this.buildInstructions(roundId).initialize_round);
  }
  async delegateRound(roundId) {
    return this.#send(this.base, this.buildInstructions(roundId).delegate_round);
  }
  async requestEvent(roundId) {
    return this.#send(this.er, this.buildInstructions(roundId).request_event, { skipPreflight: true });
  }
  async flip(roundId, direction) {
    return this.#send(this.er, this.buildInstructions(roundId).flip(direction), { skipPreflight: true });
  }
  async settle(roundId) {
    return this.#send(this.er, this.buildInstructions(roundId).settle_and_undelegate, { skipPreflight: true });
  }
  async recordResult(roundId) {
    return this.#send(this.base, this.buildInstructions(roundId).record_result);
  }

  /** Read round state from the ER (live during play) or base (after settle). */
  async fetchRound(roundId, { er = true } = {}) {
    const info = await (er ? this.er : this.base).getAccountInfo(this.roundPda(roundId));
    return info ? decodePlayerRound(info.data) : null;
  }
  async fetchStats() {
    const info = await this.base.getAccountInfo(this.statsPda());
    return info ? decodePlayerStats(info.data) : null;
  }
  /** Oracle freshness pre-check so the UI can warn before a flip tx. */
  async oracleStatus() {
    const { PublicKey } = W3();
    const info = await this.er.getAccountInfo(new PublicKey(PYTH_SOL_USD_DEVNET));
    return info ? decodePythPrice(info.data) : null;
  }
  /** Is the program deployed on devnet yet? (null until deploy lands) */
  async programDeployed() {
    return (await this.base.getAccountInfo(this.programId)) !== null;
  }
}
