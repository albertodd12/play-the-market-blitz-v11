//! Play the Market — 60-second Long/Short battle (Solana Blitz v11).
//!
//! Flow: initialize_round (base) -> delegate_round (base) ->
//! request_event (ER, VRF) -> callback_event (ER) -> flip (ER) ->
//! settle_and_undelegate (ER -> base) -> record_result (base, leaderboard).
//!
//! Fairness properties, as implemented and locally tested:
//! - The round event multiplier is drawn by MagicBlock VRF inside the ER;
//!   the player cannot choose it (default x1 until the callback lands).
//! - Flip and settle prices are read from a Pyth `PriceUpdateV2` account:
//!   owner must be the Pyth receiver program, embedded feed id must be
//!   SOL/USD, publish time must be fresh, confidence must be tight.
//!   The client no longer supplies prices.
//! Honest interim label: not yet deployed to devnet (no devnet SOL), so
//! these paths are proven in MagicSVM only, not with live txs yet.
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::vrf::{
    instructions::{create_request_scoped_randomness_ix, RequestRandomnessParams},
    types::SerializableAccountMeta,
};

declare_id!("7NxdM45ogDygecamStEoaTE3xHnD3wCVsosR9jx9iEgx");

pub const ROUND_SEED: &[u8] = b"round";
pub const STATS_SEED: &[u8] = b"stats";

/// Pyth receiver program (owns PriceUpdateV2 accounts).
pub const PYTH_RECEIVER_ID: Pubkey =
    Pubkey::from_str_const("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
/// Pyth SOL/USD feed id (pyth.network/developers/price-feed-ids).
pub const SOL_USD_FEED_ID: [u8; 32] = [
    0xef, 0x0d, 0x8b, 0x6f, 0xda, 0x2c, 0xeb, 0xa4, 0x1d, 0xa1, 0x5d, 0x40, 0x95, 0xd1, 0xda, 0x39,
    0x2a, 0x0d, 0x2f, 0x8e, 0xd0, 0xc6, 0xc7, 0xbc, 0x0f, 0x4c, 0xfa, 0xc8, 0xc2, 0x80, 0xb5, 0x6d,
];
pub const MAX_PRICE_AGE_SECONDS: i64 = 60;
/// Reject oracle prints whose confidence interval exceeds 1% of price.
pub const MAX_CONF_BPS: u128 = 100;

// PriceUpdateV2 layout (pyth-solana-receiver-sdk): 8 discriminator,
// 32 write_authority, 1 verification_level, then PriceMessage:
// 32 feed_id, i64 price, u64 conf, i32 exponent, i64 publish_time, ...
const FEED_ID_OFFSET: usize = 41;
const PRICE_OFFSET: usize = 73;
const CONF_OFFSET: usize = 81;
const EXPONENT_OFFSET: usize = 89;
const PUBLISH_TIME_OFFSET: usize = 93;
const PRICE_UPDATE_MIN_LEN: usize = 101;

/// Parse + validate a PriceUpdateV2 account, return USD price x 1e6.
fn oracle_price_e6(account: &AccountInfo, now: i64) -> Result<u64> {
    require_keys_eq!(*account.owner, PYTH_RECEIVER_ID, GameError::BadOracleOwner);
    let data = account.try_borrow_data()?;
    parse_price_update_e6(&data, now)
}

fn parse_price_update_e6(data: &[u8], now: i64) -> Result<u64> {
    require!(data.len() >= PRICE_UPDATE_MIN_LEN, GameError::BadOracleAccount);
    require!(
        data[FEED_ID_OFFSET..FEED_ID_OFFSET + 32] == SOL_USD_FEED_ID,
        GameError::BadOracleFeed
    );
    let price = i64::from_le_bytes(data[PRICE_OFFSET..PRICE_OFFSET + 8].try_into().unwrap());
    let conf = u64::from_le_bytes(data[CONF_OFFSET..CONF_OFFSET + 8].try_into().unwrap());
    let exponent =
        i32::from_le_bytes(data[EXPONENT_OFFSET..EXPONENT_OFFSET + 4].try_into().unwrap());
    let publish_time =
        i64::from_le_bytes(data[PUBLISH_TIME_OFFSET..PUBLISH_TIME_OFFSET + 8].try_into().unwrap());
    require!(price > 0, GameError::BadPrice);
    require!(
        now - publish_time <= MAX_PRICE_AGE_SECONDS && publish_time - now <= MAX_PRICE_AGE_SECONDS,
        GameError::StaleOraclePrice
    );
    require!(
        (conf as u128) * 10_000 <= (price as u128) * MAX_CONF_BPS,
        GameError::OracleConfTooWide
    );
    // price x 10^exponent USD -> USD x 1e6
    let shift = exponent + 6;
    let scaled: i128 = if shift >= 0 {
        (price as i128)
            .checked_mul(10i128.pow(shift as u32))
            .ok_or(GameError::MathOverflow)?
    } else {
        (price as i128) / 10i128.pow((-shift) as u32)
    };
    require!(scaled > 0, GameError::BadPrice);
    u64::try_from(scaled).map_err(|_| error!(GameError::MathOverflow))
}

/// VRF byte -> event multiplier (x10): x1 50%, x1.5 25%, x2 15%, x3 10%.
fn multiplier_from_randomness(randomness: &[u8; 32]) -> u16 {
    match randomness[0] % 100 {
        0..=49 => 10,
        50..=74 => 15,
        75..=89 => 20,
        _ => 30,
    }
}

fn pnl_bps(direction: i8, entry_price_e6: u64, price_e6: u64) -> Result<i64> {
    if direction == 0 || entry_price_e6 == 0 {
        return Ok(0);
    }
    let diff = price_e6 as i128 - entry_price_e6 as i128;
    let bps = direction as i128 * diff * 10_000 / entry_price_e6 as i128;
    i64::try_from(bps).map_err(|_| error!(GameError::MathOverflow))
}

fn close_position(round: &mut PlayerRound, price_e6: u64) -> Result<()> {
    let delta = pnl_bps(round.direction, round.entry_price_e6, price_e6)?;
    round.locked_pnl_bps = round
        .locked_pnl_bps
        .checked_add(delta)
        .ok_or(GameError::MathOverflow)?;
    round.entry_price_e6 = price_e6;
    Ok(())
}

#[ephemeral]
#[program]
pub mod play_the_market {
    use super::*;

    /// Base layer: create the player's round PDA. Player starts FLAT,
    /// event multiplier x1 until the VRF callback resolves it.
    pub fn initialize_round(ctx: Context<InitializeRound>, round_id: u64) -> Result<()> {
        let round = &mut ctx.accounts.round;
        round.player = ctx.accounts.player.key();
        round.round_id = round_id;
        round.direction = 0;
        round.entry_price_e6 = 0;
        round.locked_pnl_bps = 0;
        round.flips = 0;
        round.event_multiplier_x10 = 10;
        round.event_resolved = false;
        round.final_points = 0;
        round.settled = false;
        round.recorded = false;
        round.bump = ctx.bumps.round;
        msg!("round {} initialized for {}", round_id, round.player);
        Ok(())
    }

    /// Base layer: delegate the round PDA to the ER validator
    /// (first remaining account, if given — same pattern as anchor-counter).
    pub fn delegate_round(ctx: Context<DelegateRound>, round_id: u64) -> Result<()> {
        let player_key = ctx.accounts.payer.key();
        let round_id_bytes = round_id.to_le_bytes();
        let seeds: Vec<&[u8]> = vec![ROUND_SEED, player_key.as_ref(), &round_id_bytes];
        ctx.accounts.delegate_pda(
            &ctx.accounts.payer,
            &seeds,
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|acc| acc.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    /// ER: request VRF randomness for the round event. The callback
    /// (next slot) sets the multiplier; the player cannot pick it.
    pub fn request_event(ctx: Context<RequestEvent>, _round_id: u64, client_seed: u8) -> Result<()> {
        let round = &ctx.accounts.round;
        require!(!round.settled, GameError::AlreadySettled);
        require!(!round.event_resolved, GameError::EventAlreadyResolved);
        require_keys_eq!(round.player, ctx.accounts.payer.key(), GameError::NotPlayer);
        let ix = create_request_scoped_randomness_ix(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::CallbackEvent::DISCRIMINATOR.to_vec(),
            caller_seed: [client_seed; 32],
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: ctx.accounts.round.key(),
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        });
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        msg!("VRF event requested for round {}", round.round_id);
        Ok(())
    }

    /// ER: VRF callback. Signer identity is validated by #[vrf_callback].
    pub fn callback_event(ctx: Context<CallbackEvent>, randomness: [u8; 32]) -> Result<()> {
        let round = &mut ctx.accounts.round;
        require!(!round.settled, GameError::AlreadySettled);
        require!(!round.event_resolved, GameError::EventAlreadyResolved);
        round.event_multiplier_x10 = multiplier_from_randomness(&randomness);
        round.event_resolved = true;
        msg!(
            "VRF event round {} multiplier_x10={}",
            round.round_id,
            round.event_multiplier_x10
        );
        Ok(())
    }

    /// ER (gasless): flip LONG/SHORT/FLAT at the current oracle price.
    /// Locks PnL of the old position, opens the new one there.
    pub fn flip(ctx: Context<Flip>, _round_id: u64, direction: i8) -> Result<()> {
        require!((-1..=1).contains(&direction), GameError::BadDirection);
        let price_e6 = oracle_price_e6(
            &ctx.accounts.price_update,
            Clock::get()?.unix_timestamp,
        )?;
        let round = &mut ctx.accounts.round;
        require!(!round.settled, GameError::AlreadySettled);
        require_keys_eq!(round.player, ctx.accounts.player.key(), GameError::NotPlayer);
        if direction != round.direction {
            close_position(round, price_e6)?;
            round.direction = direction;
            round.flips = round.flips.checked_add(1).ok_or(GameError::MathOverflow)?;
        }
        msg!(
            "flip -> {} @ oracle {} locked_bps={} flips={}",
            round.direction,
            price_e6,
            round.locked_pnl_bps,
            round.flips
        );
        Ok(())
    }

    /// ER: settle at the current oracle price, commit the round back to
    /// base layer and undelegate. Points = total PnL bps x multiplier.
    pub fn settle_and_undelegate(ctx: Context<Settle>, _round_id: u64) -> Result<()> {
        let price_e6 = oracle_price_e6(
            &ctx.accounts.price_update,
            Clock::get()?.unix_timestamp,
        )?;
        let round = &mut ctx.accounts.round;
        require!(!round.settled, GameError::AlreadySettled);
        require_keys_eq!(round.player, ctx.accounts.payer.key(), GameError::NotPlayer);
        close_position(round, price_e6)?;
        round.direction = 0;
        round.final_points = round
            .locked_pnl_bps
            .checked_mul(round.event_multiplier_x10 as i64)
            .ok_or(GameError::MathOverflow)?;
        round.settled = true;
        msg!(
            "settled @ oracle {} bps={} multiplier_x10={} points={}",
            price_e6,
            round.locked_pnl_bps,
            round.event_multiplier_x10,
            round.final_points
        );
        round.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.round.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    /// Base layer: fold a settled round into the player's leaderboard
    /// stats PDA and close the round PDA (rent back to player), so a
    /// round can be recorded exactly once.
    pub fn record_result(ctx: Context<RecordResult>, _round_id: u64) -> Result<()> {
        let round = &mut ctx.accounts.round;
        require!(round.settled, GameError::NotSettled);
        require!(!round.recorded, GameError::AlreadyRecorded);
        require_keys_eq!(round.player, ctx.accounts.player.key(), GameError::NotPlayer);
        round.recorded = true;
        let stats = &mut ctx.accounts.stats;
        if stats.player == Pubkey::default() {
            stats.player = ctx.accounts.player.key();
            stats.bump = ctx.bumps.stats;
        }
        stats.rounds = stats.rounds.checked_add(1).ok_or(GameError::MathOverflow)?;
        stats.total_points = stats
            .total_points
            .checked_add(round.final_points)
            .ok_or(GameError::MathOverflow)?;
        if round.final_points > stats.best_points {
            stats.best_points = round.final_points;
        }
        msg!(
            "recorded round {} points={} best={} total={} rounds={}",
            round.round_id,
            round.final_points,
            stats.best_points,
            stats.total_points,
            stats.rounds
        );
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct InitializeRound<'info> {
    #[account(
        init,
        payer = player,
        space = 8 + PlayerRound::INIT_SPACE,
        seeds = [ROUND_SEED, player.key().as_ref(), &round_id.to_le_bytes()],
        bump
    )]
    pub round: Account<'info, PlayerRound>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateRound<'info> {
    pub payer: Signer<'info>,
    /// CHECK: the round PDA to delegate; seeds verified by delegate CPI.
    #[account(mut, del)]
    pub pda: UncheckedAccount<'info>,
}

#[vrf]
#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct RequestEvent<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        seeds = [ROUND_SEED, payer.key().as_ref(), &round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, PlayerRound>,
    /// CHECK: validated by the ephemeral VRF program when it processes the request
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct CallbackEvent<'info> {
    #[account(mut)]
    pub round: Account<'info, PlayerRound>,
}

#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct Flip<'info> {
    #[account(
        mut,
        seeds = [ROUND_SEED, player.key().as_ref(), &round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, PlayerRound>,
    pub player: Signer<'info>,
    /// CHECK: Pyth PriceUpdateV2; owner/feed/freshness validated in handler.
    pub price_update: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct Settle<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [ROUND_SEED, payer.key().as_ref(), &round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, PlayerRound>,
    /// CHECK: Pyth PriceUpdateV2; owner/feed/freshness validated in handler.
    pub price_update: UncheckedAccount<'info>,
}

#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct RecordResult<'info> {
    #[account(
        mut,
        seeds = [ROUND_SEED, player.key().as_ref(), &round_id.to_le_bytes()],
        bump = round.bump,
        close = player
    )]
    pub round: Account<'info, PlayerRound>,
    #[account(
        init_if_needed,
        payer = player,
        space = 8 + PlayerStats::INIT_SPACE,
        seeds = [STATS_SEED, player.key().as_ref()],
        bump
    )]
    pub stats: Account<'info, PlayerStats>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct PlayerRound {
    pub player: Pubkey,
    pub round_id: u64,
    pub direction: i8,
    pub entry_price_e6: u64,
    pub locked_pnl_bps: i64,
    pub flips: u32,
    pub event_multiplier_x10: u16,
    pub event_resolved: bool,
    pub final_points: i64,
    pub settled: bool,
    pub recorded: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct PlayerStats {
    pub player: Pubkey,
    pub rounds: u64,
    pub total_points: i64,
    pub best_points: i64,
    pub bump: u8,
}

#[error_code]
pub enum GameError {
    #[msg("Round already settled")]
    AlreadySettled,
    #[msg("Round not settled yet")]
    NotSettled,
    #[msg("Round already recorded on leaderboard")]
    AlreadyRecorded,
    #[msg("Event already resolved by VRF")]
    EventAlreadyResolved,
    #[msg("Direction must be -1, 0 or 1")]
    BadDirection,
    #[msg("Price must be > 0")]
    BadPrice,
    #[msg("Signer is not the round player")]
    NotPlayer,
    #[msg("Price account not owned by Pyth receiver")]
    BadOracleOwner,
    #[msg("Price account too small")]
    BadOracleAccount,
    #[msg("Price feed is not SOL/USD")]
    BadOracleFeed,
    #[msg("Oracle price stale")]
    StaleOraclePrice,
    #[msg("Oracle confidence interval too wide")]
    OracleConfTooWide,
    #[msg("Math overflow")]
    MathOverflow,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn price_update_data(price: i64, conf: u64, exponent: i32, publish_time: i64) -> Vec<u8> {
        let mut data = vec![0u8; 133];
        data[FEED_ID_OFFSET..FEED_ID_OFFSET + 32].copy_from_slice(&SOL_USD_FEED_ID);
        data[PRICE_OFFSET..PRICE_OFFSET + 8].copy_from_slice(&price.to_le_bytes());
        data[CONF_OFFSET..CONF_OFFSET + 8].copy_from_slice(&conf.to_le_bytes());
        data[EXPONENT_OFFSET..EXPONENT_OFFSET + 4].copy_from_slice(&exponent.to_le_bytes());
        data[PUBLISH_TIME_OFFSET..PUBLISH_TIME_OFFSET + 8]
            .copy_from_slice(&publish_time.to_le_bytes());
        data
    }

    #[test]
    fn pnl_bps_long_short_flat() {
        assert_eq!(pnl_bps(1, 100_000_000, 101_000_000).unwrap(), 100);
        assert_eq!(pnl_bps(-1, 100_000_000, 101_000_000).unwrap(), -100);
        assert_eq!(pnl_bps(0, 100_000_000, 101_000_000).unwrap(), 0);
        assert_eq!(pnl_bps(1, 0, 101_000_000).unwrap(), 0);
    }

    #[test]
    fn oracle_parse_scales_and_validates() {
        // $100.00 at exponent -2, fresh, tight conf.
        let data = price_update_data(10_000, 5, -2, 1_000);
        assert_eq!(parse_price_update_e6(&data, 1_030).unwrap(), 100_000_000);
        // $57.60 at exponent -8 (typical Pyth SOL/USD).
        let data = price_update_data(5_760_000_000, 1_000_000, -8, 1_000);
        assert_eq!(parse_price_update_e6(&data, 1_000).unwrap(), 57_600_000);
        // Stale, wrong feed, wide conf all rejected.
        assert!(parse_price_update_e6(&data, 1_000 + 61).is_err());
        let mut bad = data.clone();
        bad[FEED_ID_OFFSET] ^= 1;
        assert!(parse_price_update_e6(&bad, 1_000).is_err());
        let wide = price_update_data(10_000, 200, -2, 1_000);
        assert!(parse_price_update_e6(&wide, 1_000).is_err());
    }

    #[test]
    fn multiplier_distribution() {
        let mut r = [0u8; 32];
        r[0] = 0;
        assert_eq!(multiplier_from_randomness(&r), 10);
        r[0] = 49;
        assert_eq!(multiplier_from_randomness(&r), 10);
        r[0] = 50;
        assert_eq!(multiplier_from_randomness(&r), 15);
        r[0] = 75;
        assert_eq!(multiplier_from_randomness(&r), 20);
        r[0] = 90;
        assert_eq!(multiplier_from_randomness(&r), 30);
        r[0] = 255; // 255 % 100 = 55
        assert_eq!(multiplier_from_randomness(&r), 15);
    }
}
