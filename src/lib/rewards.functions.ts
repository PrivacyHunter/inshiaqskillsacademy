import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { coinsToPkr, emptyRewardSettings, rewardSettingsSchema, withdrawalSchema } from "./rewards";

async function exchangeRates() {
  const response = await fetch("https://open.er-api.com/v6/latest/PKR", { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Currency rates are temporarily unavailable");
  const raw = await response.json();
  const parsed = z.object({ result: z.literal("success"), time_last_update_unix: z.number(), rates: z.record(z.number().positive()) }).parse(raw);
  if (Date.now() / 1000 - parsed.time_last_update_unix > 3 * 86400) throw new Error("Currency rates are out of date");
  return { rates: parsed.rates, date: new Date(parsed.time_last_update_unix * 1000).toISOString().slice(0, 10) };
}

export const getRewardRates = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(exchangeRates);

export const getRewardWallet = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  // Creating a wallet is privileged; the identity is always taken from the verified session.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error: createError } = await supabaseAdmin.from("reward_wallets").upsert({ user_id: context.userId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (createError) throw new Error(createError.message);
  const [wallet, ledger, withdrawals, settings] = await Promise.all([
    context.supabase.from("reward_wallets").select("*").eq("user_id", context.userId).single(),
    context.supabase.from("reward_ledger").select("*").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100),
    context.supabase.from("reward_withdrawals").select("*").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100),
    context.supabase.from("reward_settings").select("*").maybeSingle(),
  ]);
  for (const result of [wallet, ledger, withdrawals, settings]) if (result.error) throw new Error(result.error.message);
  return { wallet: wallet.data, ledger: ledger.data ?? [], withdrawals: withdrawals.data ?? [], settings: settings.data ?? emptyRewardSettings };
});

export const claimReward = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ task: z.enum(["signup", "checkin"]) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: credited, error } = await context.supabase.rpc("reward_claim", { _task: data.task });
    if (error) throw new Error(error.message);
    return { credited };
  });

export const attachReferral = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ code: z.string().regex(/^[A-Fa-f0-9]{32}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("reward_attach_referral", { _code: data.code });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const rewardWatchTick = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ lectureId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: seconds, error } = await supabaseAdmin.rpc("reward_watch_for_user", { _user: context.userId, _lecture: data.lectureId });
    if (error) throw new Error(error.message);
    return { seconds };
  });

export const requestRewardWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i) => withdrawalSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { rates, date } = await exchangeRates();
    const rate = rates[data.currency];
    if (!rate) throw new Error("This currency is not available");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: id, error } = await supabaseAdmin.rpc("reward_request_for_user", {
      _user: context.userId, _coins: data.coins, _currency: data.currency, _amount: coinsToPkr(data.coins) * rate,
      _rate: rate, _date: date, _details: data.details,
    });
    if (error) throw new Error(error.message);
    return { id };
  });

export const getAdminRewards = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.from("user_roles").select("id").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Admin required");
  const [settings, withdrawals, wallets] = await Promise.all([
    context.supabase.from("reward_settings").select("*").maybeSingle(),
    context.supabase.from("reward_withdrawals").select("*").order("created_at", { ascending: false }).limit(200),
    context.supabase.from("reward_wallets").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  for (const result of [settings, withdrawals, wallets]) if (result.error) throw new Error(result.error.message);
  return { settings: settings.data ?? emptyRewardSettings, withdrawals: withdrawals.data ?? [], wallets: wallets.data ?? [] };
});

export const saveRewardSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i) => rewardSettingsSchema.parse(i)).handler(async ({ data, context }) => {
    const role = await context.supabase.from("user_roles").select("id").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (role.error || !role.data) throw new Error("Admin required");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("reward_settings").upsert({ id: true, ...data });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reviewRewardWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ id: z.string().uuid(), status: z.enum(["paid", "rejected"]), reference: z.string().trim().min(3).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("reward_review_withdrawal", { _id: data.id, _status: data.status, _reference: data.reference });
    if (error) throw new Error(error.message);
    return { ok: true };
  });