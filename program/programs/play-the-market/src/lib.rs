//! Play the Market — 60-second Long/Short battle (Solana Blitz v11).
//!
//! Day-1 scope (local validator / MagicSVM, no devnet SOL needed):
//! initialize_round -> delegate_round -> flip (ER) -> settle_and_undelegate.
//!
//! Honest interim labels:
//! - Prices are client-supplied (`price_e6`, USD x 1e6) until the on-chain
//!   oracle step lands (BUILD-PLAN day 5). Do not claim cheat-proof settle yet.
//! - `event_multiplier_x10` is set at initialize until the VRF
//!   request/callback step lands (BUILD-PLAN day 4).
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;

declare_id!("7NxdM45ogDygecamStEoaTE3xHnD3wCVsosR9jx9iEgx");

pub const ROUND_SEED: &[u8] = b"round";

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

    /// Base layer: create the player's round PDA. Player starts FLAT.
    pub fn initialize_round(
        ctx: Context<InitializeRound>,
        round_id: u64,
        start_price_e6: u64,
        event_multiplier_x10: u16,
    ) -> Result<()> {
        require!(start_price_e6 > 0, GameError::BadPrice);
        require!(
            matches!(event_multiplier_x10, 10 | 15 | 20 | 30),
            GameError::BadMultiplier
        );
        let round = &mut ctx.accounts.round;
        round.player = ctx.accounts.player.key();
        round.round_id = round_id;
        round.direction = 0;
        round.entry_price_e6 = start_price_e6;
        round.locked_pnl_bps = 0;
        round.flips = 0;
        round.event_multiplier_x10 = event_multiplier_x10;
        round.final_points = 0;
        round.settled = false;
        round.bump = ctx.bumps.round;
        msg!(
            "round {} initialized for {} at {}",
            round_id,
            round.player,
            start_price_e6
        );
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

    /// ER (gasless): flip LONG/SHORT/FLAT. Locks PnL of the old position
    /// at `price_e6`, opens the new one there.
    pub fn flip(ctx: Context<Flip>, _round_id: u64, direction: i8, price_e6: u64) -> Result<()> {
        require!((-1..=1).contains(&direction), GameError::BadDirection);
        require!(price_e6 > 0, GameError::BadPrice);
        let round = &mut ctx.accounts.round;
        require!(!round.settled, GameError::AlreadySettled);
        require_keys_eq!(round.player, ctx.accounts.player.key(), GameError::NotPlayer);
        if direction != round.direction {
            close_position(round, price_e6)?;
            round.direction = direction;
            round.flips = round.flips.checked_add(1).ok_or(GameError::MathOverflow)?;
        }
        msg!(
            "flip -> {} @ {} locked_bps={} flips={}",
            round.direction,
            price_e6,
            round.locked_pnl_bps,
            round.flips
        );
        Ok(())
    }

    /// ER: settle at `price_e6`, commit the round back to base layer and
    /// undelegate. Points = total PnL bps x event multiplier
    /// (1% = 100 bps = 1000 points before multiplier).
    pub fn settle_and_undelegate(
        ctx: Context<Settle>,
        _round_id: u64,
        price_e6: u64,
    ) -> Result<()> {
        require!(price_e6 > 0, GameError::BadPrice);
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
            "settled bps={} multiplier_x10={} points={}",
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
    pub final_points: i64,
    pub settled: bool,
    pub bump: u8,
}

#[error_code]
pub enum GameError {
    #[msg("Round already settled")]
    AlreadySettled,
    #[msg("Direction must be -1, 0 or 1")]
    BadDirection,
    #[msg("Price must be > 0")]
    BadPrice,
    #[msg("Multiplier must be 10, 15, 20 or 30 (x10)")]
    BadMultiplier,
    #[msg("Signer is not the round player")]
    NotPlayer,
    #[msg("Math overflow")]
    MathOverflow,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pnl_bps_long_short_flat() {
        // $100.00 -> $101.00 = +100 bps long, -100 bps short.
        assert_eq!(pnl_bps(1, 100_000_000, 101_000_000).unwrap(), 100);
        assert_eq!(pnl_bps(-1, 100_000_000, 101_000_000).unwrap(), -100);
        assert_eq!(pnl_bps(0, 100_000_000, 101_000_000).unwrap(), 0);
        assert_eq!(pnl_bps(1, 0, 101_000_000).unwrap(), 0);
    }
}
