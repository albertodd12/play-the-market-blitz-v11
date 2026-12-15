//! MagicSVM local flow: initialize (base) -> delegate (base) ->
//! request_event VRF (ER) -> callback (next slot) -> flip LONG/SHORT at
//! oracle prices (ER) -> settle_and_undelegate (ER->base) ->
//! record_result leaderboard (base). No devnet SOL needed.
use {
    anchor_lang::{
        prelude::Pubkey, system_program, AccountDeserialize, Id, InstructionData, ToAccountMetas,
    },
    ephemeral_rollups_sdk::{
        anchor::{DelegationProgram, MagicProgram},
        consts::{DELEGATION_PROGRAM_ID, MAGIC_CONTEXT_ID},
        pda::{
            delegate_buffer_pda_from_delegated_account_and_owner_program,
            delegation_metadata_pda_from_delegated_account,
            delegation_record_pda_from_delegated_account,
        },
    },
    magicsvm::{MagicSVM, TransactionTarget},
    play_the_market::{
        accounts, instruction, PlayerRound, PlayerStats, PYTH_RECEIVER_ID, ROUND_SEED,
        SOL_USD_FEED_ID, STATS_SEED,
    },
    solana_account::Account,
    solana_address::Address,
    solana_clock::Clock,
    solana_instruction::{AccountMeta, Instruction},
    solana_keypair::Keypair,
    solana_message::Message,
    solana_native_token::LAMPORTS_PER_SOL,
    solana_signer::Signer,
    solana_transaction::Transaction,
    std::path::PathBuf,
};

const VRF_PROGRAM_ID: Pubkey =
    Pubkey::from_str_const("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
const DEFAULT_EPHEMERAL_QUEUE: Pubkey =
    Pubkey::from_str_const("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
const SLOT_HASHES: Pubkey = Pubkey::from_str_const("SysvarS1otHashes111111111111111111111111111");
const NOW: i64 = 1_700_000_000;

fn as_pubkey(address: &Address) -> Pubkey {
    Pubkey::new_from_array(address.to_bytes())
}
fn as_address(pubkey: Pubkey) -> Address {
    Address::new_from_array(pubkey.to_bytes())
}

fn ix(data: impl InstructionData, accounts: impl ToAccountMetas) -> Instruction {
    Instruction {
        program_id: as_address(play_the_market::ID),
        accounts: accounts
            .to_account_metas(None)
            .into_iter()
            .map(|m| AccountMeta {
                pubkey: as_address(m.pubkey),
                is_signer: m.is_signer,
                is_writable: m.is_writable,
            })
            .collect(),
        data: data.data(),
    }
}

fn send(svm: &mut MagicSVM, target: TransactionTarget, payer: &Keypair, ix: Instruction, label: &str) {
    let tx = Transaction::new(
        &[payer],
        Message::new(&[ix], Some(&payer.pubkey())),
        svm.latest_blockhash_for(target),
    );
    if let Err(failed) = svm.send_transaction_to(target, tx) {
        panic!("{label} failed on {target:?}: {:?}\nlogs: {:#?}", failed.err, failed.meta.logs);
    }
    svm.expire_blockhash_for(target);
}

fn send_expect_err(
    svm: &mut MagicSVM,
    target: TransactionTarget,
    payer: &Keypair,
    ix: Instruction,
    label: &str,
    needle: &str,
) {
    let tx = Transaction::new(
        &[payer],
        Message::new(&[ix], Some(&payer.pubkey())),
        svm.latest_blockhash_for(target),
    );
    let err = svm
        .send_transaction_to(target, tx)
        .expect_err(&format!("{label} should fail"));
    let logs = err.meta.logs.join("\n");
    assert!(logs.contains(needle), "{label}: expected {needle}, got:\n{logs}");
    svm.expire_blockhash_for(target);
}

fn read_round(svm: &MagicSVM, target: TransactionTarget, round: &Address) -> PlayerRound {
    let account = svm
        .get_account_for(target, round)
        .unwrap_or_else(|| panic!("round missing on {target:?}"));
    PlayerRound::try_deserialize(&mut &account.data[..]).expect("deserialize PlayerRound")
}

/// Install a synthetic Pyth PriceUpdateV2 account (SOL/USD, exponent -2)
/// owned by the Pyth receiver program, like the official oracle example
/// fixtures. Returns its pubkey.
fn install_oracle(svm: &mut MagicSVM, price_usd_cents: i64, publish_time: i64) -> Pubkey {
    let key = Pubkey::new_unique();
    let mut data = vec![0u8; 133];
    data[41..73].copy_from_slice(&SOL_USD_FEED_ID);
    data[73..81].copy_from_slice(&price_usd_cents.to_le_bytes());
    data[81..89].copy_from_slice(&5u64.to_le_bytes()); // conf
    data[89..93].copy_from_slice(&(-2i32).to_le_bytes()); // exponent
    data[93..101].copy_from_slice(&publish_time.to_le_bytes());
    svm.set_account(
        as_address(key),
        Account {
            lamports: LAMPORTS_PER_SOL / 100,
            data,
            owner: as_address(PYTH_RECEIVER_ID),
            executable: false,
            rent_epoch: 0,
        },
    )
    .expect("set oracle account");
    key
}

#[test]
fn play_the_market_vrf_oracle_leaderboard_flow() {
    let payer = Keypair::new();
    let player = as_pubkey(&payer.pubkey());
    let round_id: u64 = 1;
    let (round, _bump) = Pubkey::find_program_address(
        &[ROUND_SEED, player.as_ref(), &round_id.to_le_bytes()],
        &play_the_market::ID,
    );
    let (stats, _sbump) =
        Pubkey::find_program_address(&[STATS_SEED, player.as_ref()], &play_the_market::ID);
    let (program_identity, _) =
        Pubkey::find_program_address(&[b"identity"], &play_the_market::ID);
    let round_address = as_address(round);

    let mut svm = MagicSVM::new();
    let so = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../target/deploy/play_the_market.so");
    svm.add_program_from_file(as_address(play_the_market::ID), &so)
        .unwrap_or_else(|e| panic!("load {}: {e}", so.display()));
    svm.airdrop(&payer.pubkey(), 2 * LAMPORTS_PER_SOL).expect("airdrop");
    let mut clock = svm.get_sysvar::<Clock>();
    clock.unix_timestamp = NOW;
    svm.set_sysvar(&clock);

    let oracle_100 = install_oracle(&mut svm, 10_000, NOW); // $100.00
    let oracle_102 = install_oracle(&mut svm, 10_200, NOW); // $102.00
    let oracle_101 = install_oracle(&mut svm, 10_100, NOW); // $101.00
    let oracle_stale = install_oracle(&mut svm, 10_000, NOW - 3_600);

    // initialize (base): FLAT, event unresolved at x1
    send(
        &mut svm,
        TransactionTarget::Base,
        &payer,
        ix(
            instruction::InitializeRound { round_id },
            accounts::InitializeRound {
                round,
                player,
                system_program: system_program::ID,
            },
        ),
        "initialize_round",
    );
    let state = read_round(&svm, TransactionTarget::Base, &round_address);
    assert_eq!(state.direction, 0);
    assert!(!state.event_resolved);
    assert_eq!(state.event_multiplier_x10, 10);

    // delegate to ER
    let validator = svm.validator_identity();
    let mut delegate_ix = ix(
        instruction::DelegateRound { round_id },
        accounts::DelegateRound {
            payer: player,
            buffer_pda: delegate_buffer_pda_from_delegated_account_and_owner_program(
                &round,
                &play_the_market::ID,
            ),
            delegation_record_pda: delegation_record_pda_from_delegated_account(&round),
            delegation_metadata_pda: delegation_metadata_pda_from_delegated_account(&round),
            pda: round,
            owner_program: play_the_market::ID,
            delegation_program: DelegationProgram::id(),
            system_program: system_program::ID,
        },
    );
    delegate_ix
        .accounts
        .push(AccountMeta::new_readonly(validator, false));
    send(&mut svm, TransactionTarget::Base, &payer, delegate_ix, "delegate_round");
    assert_eq!(
        svm.get_account_for(TransactionTarget::Base, &round_address).unwrap().owner,
        as_address(DELEGATION_PROGRAM_ID),
        "delegated"
    );

    // VRF request in ER; callback lands next slot and resolves the event.
    send(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::RequestEvent { _round_id: round_id, client_seed: 7 },
            accounts::RequestEvent {
                payer: player,
                round,
                oracle_queue: DEFAULT_EPHEMERAL_QUEUE,
                program_identity,
                vrf_program: VRF_PROGRAM_ID,
                slot_hashes: SLOT_HASHES,
                system_program: system_program::ID,
            },
        ),
        "request_event (ER)",
    );
    assert!(!read_round(&svm, TransactionTarget::Ephemeral, &round_address).event_resolved);
    let slot = svm.get_sysvar::<Clock>().slot;
    let results = svm.warp_to_slot(slot + 1);
    assert_eq!(results.len(), 1, "one VRF callback");
    results.into_iter().next().unwrap().expect("VRF callback succeeds");
    // warp may move the clock; pin it back for oracle freshness.
    let mut clock = svm.get_sysvar::<Clock>();
    clock.unix_timestamp = NOW;
    svm.set_sysvar(&clock);
    let state = read_round(&svm, TransactionTarget::Ephemeral, &round_address);
    assert!(state.event_resolved, "VRF callback resolved event");
    assert!(matches!(state.event_multiplier_x10, 10 | 15 | 20 | 30));
    let multiplier = state.event_multiplier_x10 as i64;

    // Stale oracle price is rejected on flip.
    send_expect_err(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::Flip { _round_id: round_id, direction: 1 },
            accounts::Flip { round, player, price_update: oracle_stale },
        ),
        "flip stale oracle",
        "StaleOraclePrice",
    );

    // Flip LONG @ oracle $100, SHORT @ oracle $102 (+200 bps locked),
    // settle @ oracle $101 (short leg +98 bps) => 298 bps x multiplier.
    send(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::Flip { _round_id: round_id, direction: 1 },
            accounts::Flip { round, player, price_update: oracle_100 },
        ),
        "flip long (ER)",
    );
    send(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::Flip { _round_id: round_id, direction: -1 },
            accounts::Flip { round, player, price_update: oracle_102 },
        ),
        "flip short (ER)",
    );
    let state = read_round(&svm, TransactionTarget::Ephemeral, &round_address);
    assert_eq!(state.direction, -1);
    assert_eq!(state.flips, 2);
    assert_eq!(state.locked_pnl_bps, 200);

    send(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::SettleAndUndelegate { _round_id: round_id },
            accounts::Settle {
                payer: player,
                round,
                price_update: oracle_101,
                magic_program: MagicProgram::id(),
                magic_context: MAGIC_CONTEXT_ID,
            },
        ),
        "settle_and_undelegate (ER)",
    );
    let state = read_round(&svm, TransactionTarget::Base, &round_address);
    assert!(state.settled);
    assert_eq!(state.locked_pnl_bps, 298);
    assert_eq!(state.final_points, 298 * multiplier);
    assert_eq!(
        svm.get_account_for(TransactionTarget::Base, &round_address).unwrap().owner,
        as_address(play_the_market::ID),
        "undelegated"
    );

    // Let any scheduled undelegation processing land, then record.
    let slot = svm.get_sysvar::<Clock>().slot;
    let _ = svm.warp_to_slot(slot + 1);
    // Leaderboard: record once, second record rejected.
    let record_ix = || {
        ix(
            instruction::RecordResult { _round_id: round_id },
            accounts::RecordResult {
                round,
                stats,
                player,
                system_program: system_program::ID,
            },
        )
    };
    send(&mut svm, TransactionTarget::Base, &payer, record_ix(), "record_result");
    let stats_account = svm
        .get_account_for(TransactionTarget::Base, &as_address(stats))
        .expect("stats account");
    let stats_state =
        PlayerStats::try_deserialize(&mut &stats_account.data[..]).expect("deserialize stats");
    assert_eq!(stats_state.rounds, 1);
    assert_eq!(stats_state.total_points, 298 * multiplier);
    assert_eq!(stats_state.best_points, 298 * multiplier);
    send_expect_err(
        &mut svm,
        TransactionTarget::Base,
        &payer,
        record_ix(),
        "record_result twice",
        "AccountNotInitialized",
    );
}
