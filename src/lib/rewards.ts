import { z } from "zod";

export const COINS_PER_PKR = 1000;
export const REFERRAL_PERCENT = 10;
export const coinsToPkr = (coins: number) => coins / COINS_PER_PKR;
export const referralCoins = (paidPkr: number) => Math.floor(paidPkr * REFERRAL_PERCENT / 100 * COINS_PER_PKR);
export const convertedCoins = (coins: number, rate: number) => coinsToPkr(coins) * rate;
export const rewardSettingsSchema = z.object({
  signup_coins: z.number().int().min(0).max(100000000),
  checkin_coins: z.number().int().min(0).max(100000000),
  ad_coins: z.number().int().min(0).max(100000000),
  watch_coins: z.number().int().min(0).max(100000000),
  min_withdraw_coins: z.number().int().min(0).max(1000000000),
  withdrawals_enabled: z.boolean(),
}).refine((s) => !s.withdrawals_enabled || s.min_withdraw_coins > 0, "Set a minimum withdrawal first");
export const withdrawalSchema = z.object({
  coins: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.string().regex(/^[A-Z]{3}$/),
  details: z.string().trim().min(10).max(1000),
});
export const emptyRewardSettings = { signup_coins: 0, checkin_coins: 0, ad_coins: 0, watch_coins: 0, min_withdraw_coins: 0, withdrawals_enabled: false };