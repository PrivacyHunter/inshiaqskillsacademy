import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Coins, Copy, CalendarCheck, UserCheck, PlayCircle, BookOpen, ArrowDownToLine } from "lucide-react";
import { toast } from "sonner";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { seo } from "@/lib/seo";
import { getRewardWallet, getRewardRates, claimReward, requestRewardWithdrawal } from "@/lib/rewards.functions";
import { coinsToPkr, convertedCoins, withdrawalSchema } from "@/lib/rewards";

export const Route = createFileRoute("/wallet")({
  head: () => seo({ title: "Coins & Referrals", description: "Your Inshiaq Skills Academy coins, referral earnings, daily tasks and withdrawal history.", path: "/wallet", noindex: true }),
  component: WalletPage,
});

function WalletPage() {
  const { user, loading } = useAuth();
  return <Layout>{loading ? <p className="px-4 py-20 text-center">Loading wallet…</p> : user ? <WalletContent userId={user.id} /> : <div className="mx-auto max-w-md px-4 py-20 text-center"><h1 className="font-display text-3xl">Coins & referrals</h1><Button asChild className="mt-6"><Link to="/auth" search={{ next: "/wallet" }}>Sign in to view wallet</Link></Button></div>}</Layout>;
}

function WalletContent({ userId }: { userId: string }) {
  const get = useServerFn(getRewardWallet), getRates = useServerFn(getRewardRates), claim = useServerFn(claimReward), withdraw = useServerFn(requestRewardWithdrawal);
  const qc = useQueryClient();
  const { data, error, isPending } = useQuery({ queryKey: ["reward-wallet", userId], queryFn: () => get() });
  const rates = useQuery({ queryKey: ["reward-rates"], queryFn: () => getRates(), staleTime: 3600000 });
  const [currency, setCurrency] = useState("PKR"), [coins, setCoins] = useState(""), [details, setDetails] = useState(""), [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  useEffect(() => {
    if (data?.wallet) setLink(`${window.location.origin}/auth?mode=signup&ref=${data.wallet.referral_code}`);
    const saved = localStorage.getItem("inshiaq-wallet-currency");
    if (saved && rates.data?.rates[saved]) setCurrency(saved);
  }, [data?.wallet?.referral_code, rates.data]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["reward-wallet", userId] });
  const earn = async (task: "signup" | "checkin") => {
    setBusy(true);
    try { const result = await claim({ data: { task } }); toast.success(result.credited ? "Coins added to wallet" : "Already claimed or reward not enabled"); await refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not claim"); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    const parsed = withdrawalSchema.safeParse({ coins: Number(coins), currency, details });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check withdrawal details"); return; }
    setBusy(true);
    try { await withdraw({ data: parsed.data }); setCoins(""); setDetails(""); await refresh(); toast.success("Withdrawal requested; coins reserved for review"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Withdrawal failed"); }
    finally { setBusy(false); }
  };
  const balance = data?.wallet?.balance ?? 0;
  const rate = rates.data?.rates[currency];
  const amount = (n: number) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 6 }).format(n);
  if (isPending) return <p className="py-20 text-center">Loading coins…</p>;
  if (error || !data) return <div className="px-4 py-20 text-center"><p role="alert" className="text-destructive">{error?.message ?? "Wallet unavailable"}</p><Button className="mt-4" onClick={() => void refresh()}>Try again</Button></div>;
  return <>
    <section className="border-b-2 border-gold bg-brand text-primary-foreground"><div className="mx-auto max-w-6xl px-4 py-10"><div className="flex items-center gap-3"><Coins className="h-8 w-8 text-gold" /><h1 className="font-display text-3xl">Coins & referrals</h1></div><div className="mt-6 grid gap-6 sm:grid-cols-3"><div><p className="text-sm text-primary-foreground/80">Available coins</p><p className="mt-1 break-words font-display text-4xl text-gold">{balance.toLocaleString()}</p></div><div><p className="text-sm text-primary-foreground/80">PKR value</p><p className="mt-1 text-2xl">PKR {coinsToPkr(balance).toLocaleString()}</p></div><div><p className="text-sm text-primary-foreground/80">Selected currency estimate</p><p className="mt-1 break-words text-2xl">{rate ? amount(convertedCoins(balance, rate)) : "Rate unavailable"}</p></div></div></div></section>
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0 space-y-8">
        <section><h2 className="font-display text-2xl">Your referral</h2><p className="mt-2 text-sm text-muted-foreground">Earn 10% when a new referred student makes their first paid course purchase and payment is approved.</p><div className="mt-4 flex gap-2"><Input aria-label="Referral link" value={link} readOnly /><Button size="icon" aria-label="Copy referral link" title="Copy referral link" onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success("Referral link copied")).catch(() => toast.error("Copy unavailable; select the link manually"))}><Copy className="h-4 w-4" /></Button></div><p className="mt-2 break-all font-mono text-xs text-muted-foreground">{data.wallet?.referral_code}</p></section>
        <section><h2 className="font-display text-2xl">Reward tasks</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{([
          { title: "Verified signup", icon: UserCheck, reward: data.settings.signup_coins, task: "signup" as const },
          { title: "Daily check-in", icon: CalendarCheck, reward: data.settings.checkin_coins, task: "checkin" as const },
          { title: "Complete a certificate ad", icon: PlayCircle, reward: data.settings.ad_coins },
          { title: "Watch a course daily · 60 sec", icon: BookOpen, reward: data.settings.watch_coins },
        ]).map((t) => <div key={t.title} className="flex min-w-0 flex-col rounded-md border border-border bg-card p-4"><t.icon className="h-5 w-5 text-primary" /><h3 className="mt-3 font-semibold">{t.title}</h3><p className="mt-1 text-sm text-muted-foreground">{t.reward > 0 ? `+${t.reward.toLocaleString()} coins` : "Not enabled yet"}</p>{t.task ? <Button variant="outline" className="mt-4" disabled={busy || !t.reward} onClick={() => void earn(t.task)}>Claim coins</Button> : <Button asChild variant="outline" className="mt-4"><Link to="/profile">My Learning</Link></Button>}</div>)}</div></section>
        <section><h2 className="font-display text-2xl">Coin history</h2><div className="mt-4 divide-y divide-border">{data.ledger.map((e) => <div key={e.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="break-words text-sm">{e.reason}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</p></div><p className={`shrink-0 text-sm font-semibold ${e.coins > 0 ? "text-success" : "text-muted-foreground"}`}>{e.coins > 0 ? "+" : ""}{e.coins.toLocaleString()}</p></div>)}{!data.ledger.length && <p className="py-4 text-sm text-muted-foreground">No coins earned yet.</p>}</div></section>
      </div>
      <aside className="min-w-0 space-y-8">
        <section className="border-t-2 border-gold pt-5"><h2 className="font-display text-2xl">Currency</h2><Label htmlFor="wallet-currency" className="mt-3 block">Display & requested currency</Label><select id="wallet-currency" className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-foreground" value={currency} onChange={(e) => { setCurrency(e.target.value); localStorage.setItem("inshiaq-wallet-currency", e.target.value); }}>{Object.keys(rates.data?.rates ?? { PKR: 1 }).sort().map((c) => <option key={c} value={c}>{c}</option>)}</select><p className="mt-3 text-xs text-muted-foreground">10,000 coins = PKR 10. Rates: {rates.data?.date ?? "unavailable"}. Estimates are not guaranteed payouts.</p>{rates.error && <p className="mt-2 text-sm text-destructive">Currency rates unavailable; withdrawals temporarily disabled.</p>}<a className="mt-2 inline-block text-xs text-primary underline" href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates by ExchangeRate-API</a></section>
        <section className="border-t border-border pt-5"><h2 className="flex items-center gap-2 font-display text-2xl"><ArrowDownToLine className="h-5 w-5" />Withdraw</h2><p className="mt-2 text-sm text-muted-foreground">{data.settings.withdrawals_enabled ? `Minimum ${data.settings.min_withdraw_coins.toLocaleString()} coins · manual payment after admin review.` : "Withdrawals are not enabled yet."}</p><p className="mt-2 text-xs text-muted-foreground">Automatic payout not connected. Local currency payment depends on your bank and admin confirmation.</p><div className="mt-4 space-y-4"><div><Label htmlFor="withdraw-coins">Coins</Label><Input id="withdraw-coins" type="number" min={data.settings.min_withdraw_coins || 1} max={balance} step={1} value={coins} onChange={(e) => setCoins(e.target.value)} /></div><p className="text-sm">Estimate: {rate ? amount(convertedCoins(Number(coins) || 0, rate)) : "Unavailable"}</p><div><Label htmlFor="withdraw-details">Payment method, account holder & account details</Label><Textarea id="withdraw-details" rows={4} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} /></div><Button className="w-full" disabled={busy || !data.settings.withdrawals_enabled || !rate} onClick={() => void submit()}>Request withdrawal</Button></div></section>
        <section><h2 className="font-display text-xl">Withdrawal history</h2><div className="mt-3 space-y-3">{data.withdrawals.map((w) => <div key={w.id} className="rounded-md border border-border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{w.coins.toLocaleString()} coins</p><Badge variant="secondary">{w.status}</Badge></div><p className="mt-2 text-sm">{new Intl.NumberFormat("en", { style: "currency", currency: w.currency }).format(w.quoted_amount)}</p>{w.payment_reference && <p className="mt-2 break-words text-xs text-muted-foreground">{w.payment_reference}</p>}</div>)}{!data.withdrawals.length && <p className="text-sm text-muted-foreground">No requests yet.</p>}</div></section>
      </aside>
    </div>
  </>;
}