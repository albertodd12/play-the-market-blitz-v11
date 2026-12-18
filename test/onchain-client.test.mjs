// Unit tests for onchain-client ix encoding + account decoding.
// Run: node test/onchain-client.test.mjs
import assert from "node:assert";
import { createRequire } from "node:module";
globalThis.solanaWeb3 = createRequire(import.meta.url)(
  "../../phantom-wallet/node_modules/@solana/web3.js");
const {
  encodeIxData, decodePlayerRound, decodePlayerStats, decodePythPrice,
  OnChainClient, PROGRAM_ID,
} = await import("../src/magicblock/onchain-client.js");

// Discriminators + arg layout (round_id u64 LE, direction i8).
assert.deepEqual([...encodeIxData.initialize_round(1)],
  [43, 135, 19, 93, 14, 225, 131, 188, 1, 0, 0, 0, 0, 0, 0, 0]);
assert.deepEqual([...encodeIxData.flip(7, -1)],
  [24, 243, 78, 161, 192, 246, 102, 103, 7, 0, 0, 0, 0, 0, 0, 0, 255]);
assert.equal(encodeIxData.request_event(3, 200).length, 17);
assert.equal(encodeIxData.settle_and_undelegate(3).length, 16);
assert.equal(encodeIxData.record_result(3).length, 16);
assert.equal(encodeIxData.delegate_round(3).length, 16);

// PlayerRound decode: build a synthetic account like lib.rs layout.
{
  const d = new Uint8Array(8 + 32 + 8 + 1 + 8 + 8 + 4 + 2 + 1 + 8 + 1 + 1 + 1);
  const dv = new DataView(d.buffer);
  dv.setBigUint64(40, 42n, true);       // round_id
  dv.setInt8(48, 1);                    // direction LONG
  dv.setBigUint64(49, 100_000_000n, true);
  dv.setBigInt64(57, -25n, true);       // locked bps
  dv.setUint32(65, 3, true);            // flips
  dv.setUint16(69, 20, true);           // multiplier x2
  d[71] = 1;                            // event resolved
  dv.setBigInt64(72, -50n, true);       // final points
  d[80] = 1;                            // settled
  const r = decodePlayerRound(d);
  assert.equal(r.roundId, 42n);
  assert.equal(r.direction, 1);
  assert.equal(r.lockedPnlBps, -25n);
  assert.equal(r.flips, 3);
  assert.equal(r.eventMultiplierX10, 20);
  assert.equal(r.eventResolved, true);
  assert.equal(r.finalPoints, -50n);
  assert.equal(r.settled, true);
  assert.equal(r.recorded, false);
}

// PlayerStats decode.
{
  const d = new Uint8Array(8 + 32 + 8 + 8 + 8 + 1);
  const dv = new DataView(d.buffer);
  dv.setBigUint64(40, 5n, true);
  dv.setBigInt64(48, 1234n, true);
  dv.setBigInt64(56, 900n, true);
  const s = decodePlayerStats(d);
  assert.deepEqual([s.rounds, s.totalPoints, s.bestPoints], [5n, 1234n, 900n]);
}

// Pyth PriceUpdateV2 decode ($55.60, exponent -8).
{
  const d = new Uint8Array(134);
  const dv = new DataView(d.buffer);
  dv.setBigInt64(73, 5_560_000_000n, true);
  dv.setBigUint64(81, 2_000_000n, true);
  dv.setInt32(89, -8, true);
  dv.setBigInt64(93, 1_000n, true);
  const p = decodePythPrice(d, 1_030);
  assert.ok(Math.abs(p.priceUsd - 55.6) < 1e-9);
  assert.equal(p.ageSec, 30);
}

// Instruction builders: account order/count per IDL, PDA derivation stable.
{
  const c = new OnChainClient();
  c.player = solanaWeb3.Keypair.generate().publicKey;
  const ix = c.buildInstructions(9);
  assert.equal(ix.initialize_round.keys.length, 3);
  assert.equal(ix.delegate_round.keys.length, 9); // 8 IDL + validator remaining
  assert.equal(ix.request_event.keys.length, 7);
  assert.equal(ix.flip(1).keys.length, 3);
  assert.equal(ix.settle_and_undelegate.keys.length, 5);
  assert.equal(ix.record_result.keys.length, 4);
  for (const k of ["initialize_round", "delegate_round", "request_event",
                   "settle_and_undelegate", "record_result"])
    assert.equal(ix[k].programId.toBase58(), PROGRAM_ID);
  assert.equal(ix.flip(-1).data.at(-1), 255);
  assert.equal(c.roundPda(9).toBase58(), ix.round.toBase58());
  assert.notEqual(c.roundPda(9).toBase58(), c.roundPda(10).toBase58());
  // Buffer PDA lives under OUR program (IDL const), record/metadata under delegation.
  const { PublicKey } = solanaWeb3;
  const round = ix.round;
  const buf = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("buffer"), round.toBuffer()], c.programId)[0];
  assert.equal(ix.delegate_round.keys[1].pubkey.toBase58(), buf.toBase58());
}

console.log("onchain-client tests: ALL PASS");
