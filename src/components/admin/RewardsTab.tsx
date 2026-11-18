import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { getAdminRewards, saveRewardSettings, reviewRewardWithdrawal } from "@/lib/rewards.functions";
import { emptyRewardSettings, rewardSettingsSchema, coinsToPkr } from "@/lib/rewards";

export function RewardsTab() {
  const get = useServerFn(getAdminRewards);
  const save = useServerFn(saveRewardSettings);
  const review = useServerFn(reviewRewardWithdrawal);
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["admin-rewards"], queryFn: () => get() });
  const [settings, setSettings] = useState(emptyRewardSettings);
  const [busy, setBusy] = useState(false);
  const [references, setReferences] = useState<Record<string, string>>({});
  useEffect(() => { if (data) setSettings(data.settings); }, [data]);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin-rewards"] }), qc.invalidateQueries({ queryKey: ["reward-wallet"] })]);
  const persist = async () => {
    const parsed = rewardSettingsSchema.safeParse(settings);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message); return; }
    setBusy(true);
    try { await save({ data: parsed.data }); await refresh(); toast.success("Reward settings saved"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  };
  const decide = async (id: string, status: "paid" | "rejected") => {
    const reference = references[id]?.trim() ?? "";
    if (reference.length < 3) { toast.error("Enter payment reference or rejection reason"); return; }
    setBusy(true);
    try { await review({ data: { id, status, reference } }); await refresh(); toast.success(status === "paid" ? "Payment recorded" : "Coins returned"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Review failed"); }
    finally { setBusy(false); }
  };
  return <div className="space-y-8">
    <div className="border-b border-border pb-6">
      <h2 className="font-display text-2xl">Coins & referrals</h2>
      <p className="mt-2 text-sm text-muted-foreground">10,000 coins = PKR 10 · First paid referral purchase earns 10% of the approved amount.</p>
      {error && <p role="alert" className="mt-3 text-destructive">{error.message}</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {([
          ["signup_coins", "Verified signup coins"], ["checkin_coins", "Daily check-in coins"],
          ["ad_coins", "Coins per completed certificate ad"], ["watch_coins", "Daily course watch coins (60 sec)"],
          ["min_withdraw_coins", "Minimum withdrawal coins"],
        ] as const).map(([key, label]) => <div key={key}><Label htmlFor={`reward-${key}`}>{label}</Label><Input id={`reward-${key}`} type="number" min={0} step={1} value={settings[key]} onChange={(e) => setSettings((s) => ({ ...s, [key]: Number(e.target.value) }))} /></div>)}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><Switch id="withdrawals-enabled" checked={settings.withdrawals_enabled} onCheckedChange={(v) => setSettings((s) => ({ ...s, withdrawals_enabled: v }))} /><Label htmlFor="withdrawals-enabled">Enable manual withdrawal requests</Label></div>
      <p className="mt-3 text-sm text-muted-foreground">Automatic payouts: not connected. Conversion does not guarantee local bank support. Daily rewards reset at midnight Pakistan time.</p>
      <Button className="mt-4" disabled={busy || !data} onClick={() => void persist()}>Save reward settings</Button>
    </div>
    <section><h3 className="font-display text-xl">Withdrawal requests</h3>
      {!data?.withdrawals.length && <p className="mt-3 text-muted-foreground">No withdrawal requests.</p>}
      <div className="mt-4 space-y-4">{data?.withdrawals.map((w) => <div key={w.id} className="rounded-md border border-border bg-card p-4">
        <div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{w.coins.toLocaleString()} coins · PKR {coinsToPkr(w.coins).toLocaleString()}</p><Badge variant="secondary">{w.status}</Badge></div>
        <p className="mt-2 text-sm">Requested: {new Intl.NumberFormat("en", { style: "currency", currency: w.currency }).format(w.quoted_amount)} · rate dated {w.rate_date}</p>
        <p className="mt-2 break-all text-xs text-muted-foreground">Student: {w.user_id}</p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm">{w.payment_details}</p>
        {w.payment_reference && <p className="mt-2 break-words text-sm">Reference / reason: {w.payment_reference}</p>}
        {w.status === "pending" && <div className="mt-3 space-y-3"><Input aria-label={`Payment reference ${w.id}`} placeholder="Payment reference or rejection reason" maxLength={200} value={references[w.id] ?? ""} onChange={(e) => setReferences((r) => ({ ...r, [w.id]: e.target.value }))} /><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void decide(w.id, "paid")}>Record completed payment</Button><Button variant="destructive" disabled={busy} onClick={() => void decide(w.id, "rejected")}>Reject & return coins</Button></div></div>}
      </div>)}</div>
    </section>
    <section><h3 className="font-display text-xl">Student wallets</h3><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border"><th className="p-2">Student</th><th className="p-2">Coins</th><th className="p-2">PKR value</th></tr></thead><tbody>{data?.wallets.map((w) => <tr key={w.user_id} className="border-b border-border"><td className="p-2 font-mono text-xs">{w.user_id}</td><td className="p-2">{w.balance.toLocaleString()}</td><td className="p-2">{coinsToPkr(w.balance).toLocaleString()}</td></tr>)}</tbody></table></div></section>
  </div>;
}