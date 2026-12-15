//! MagicSVM local ER flow: initialize (base) -> delegate (base) ->
//! flip LONG (ER) -> flip SHORT (ER) -> settle_and_undelegate (ER->base).
//! No devnet SOL needed; payer is airdropped inside MagicSVM.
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
    play_the_market::{accounts, instruction, PlayerRound, ROUND_SEED},
    solana_address::Address,
    solana_instruction::{AccountMeta, Instruction},
    solana_keypair::Keypair,
    solana_message::Message,
    solana_native_token::LAMPORTS_PER_SOL,
    solana_signer::Signer,
    solana_transaction::Transaction,
    std::path::PathBuf,
};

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

fn read_round(svm: &MagicSVM, target: TransactionTarget, round: &Address) -> PlayerRound {
    let account = svm
        .get_account_for(target, round)
        .unwrap_or_else(|| panic!("round missing on {target:?}"));
    PlayerRound::try_deserialize(&mut &account.data[..]).expect("deserialize PlayerRound")
}

#[test]
fn play_the_market_local_er_flow() {
    let payer = Keypair::new();
    let player = as_pubkey(&payer.pubkey());
    let round_id: u64 = 1;
    let (round, _bump) = Pubkey::find_program_address(
        &[ROUND_SEED, player.as_ref(), &round_id.to_le_bytes()],
        &play_the_market::ID,
    );
    let round_address = as_address(round);

    let mut svm = MagicSVM::new();
    let so = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../target/deploy/play_the_market.so");
    svm.add_program_from_file(as_address(play_the_market::ID), &so)
        .unwrap_or_else(|e| panic!("load {}: {e}", so.display()));
    svm.airdrop(&payer.pubkey(), 2 * LAMPORTS_PER_SOL).expect("airdrop");

    // initialize at $100.00, event x2
    send(
        &mut svm,
        TransactionTarget::Base,
        &payer,
        ix(
            instruction::InitializeRound {
                round_id,
                start_price_e6: 100_000_000,
                event_multiplier_x10: 20,
            },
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
    assert_eq!(state.flips, 0);
    assert!(!state.settled);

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
    let base_owner = svm
        .get_account_for(TransactionTarget::Base, &round_address)
        .expect("round on base")
        .owner;
    assert_eq!(base_owner, as_address(DELEGATION_PROGRAM_ID), "delegated");

    // ER flip LONG at $100, then SHORT at $102 (+200 bps locked),
    // settle at $101 (short leg +98 bps) => 298 bps x2 => 5960 points.
    send(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::Flip { _round_id: round_id, direction: 1, price_e6: 100_000_000 },
            accounts::Flip { round, player },
        ),
        "flip long (ER)",
    );
    send(
        &mut svm,
        TransactionTarget::Ephemeral,
        &payer,
        ix(
            instruction::Flip { _round_id: round_id, direction: -1, price_e6: 102_000_000 },
            accounts::Flip { round, player },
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
            instruction::SettleAndUndelegate { _round_id: round_id, price_e6: 101_000_000 },
            accounts::Settle {
                payer: player,
                round,
                magic_program: MagicProgram::id(),
                magic_context: MAGIC_CONTEXT_ID,
            },
        ),
        "settle_and_undelegate (ER)",
    );

    // Committed back to base, undelegated, settled with final points.
    let state = read_round(&svm, TransactionTarget::Base, &round_address);
    assert!(state.settled);
    assert_eq!(state.locked_pnl_bps, 298);
    assert_eq!(state.final_points, 5960);
    let base_owner = svm
        .get_account_for(TransactionTarget::Base, &round_address)
        .expect("round on base")
        .owner;
    assert_eq!(base_owner, as_address(play_the_market::ID), "undelegated");
}
