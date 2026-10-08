import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0] ?? {});
  const esc = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
}
function save(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) { toast.error("No data to export"); return; }
  const blob = new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

export function ReportsTab() {
  const { data: pays } = useQuery({
    queryKey: ["report-payments"],
    queryFn: async () => (await supabase.from("enrollments").select("*, courses(title), profiles(full_name,email,phone)").order("created_at", { ascending: false })).data ?? [],
  });
  const { data: certs } = useQuery({
    queryKey: ["report-certs"],
    queryFn: async () => (await supabase.from("certificate_requests").select("*").order("created_at", { ascending: false })).data ?? [],
  });
  const { data: adSetting } = useQuery({
    queryKey: ["setting-ad-videos"],
    queryFn: async () => (await supabase.from("site_settings").select("value").eq("key", "ad_videos").maybeSingle()).data?.value ?? "",
  });
  const [ads, setAds] = useState("");
  useEffect(() => setAds(adSetting ?? ""), [adSetting]);

  const monthly = useMemo(() => {
    const m: Record<string, { course: number; cert: number; count: number }> = {};
    for (const p of pays ?? []) {
      if (p.status !== "approved") continue;
      const k = (p.reviewed_at ?? p.created_at).slice(0, 7);
      m[k] ??= { course: 0, cert: 0, count: 0 };
      m[k].course += Number(p.amount ?? 0); m[k].count++;
    }
    for (const c of certs ?? []) {
      if (!["approved", "delivered"].includes(c.status)) continue;
      const k = c.updated_at.slice(0, 7);
      m[k] ??= { course: 0, cert: 0, count: 0 };
      m[k].cert += Number(c.amount ?? 0);
    }
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0]));
  }, [pays, certs]);

  const exportPayments = () => save("payments", (pays ?? []).map((p: any) => ({
    challan_no: p.challan_no, student: p.profiles?.full_name, email: p.profiles?.email, phone: p.profiles?.phone,
    course: p.courses?.title, status: p.status, original: p.original_amount, discount: p.discount_amount, paid: p.amount,
    coupon: p.coupon_code, method: p.payment_method_name, trx: p.transaction_id, created: p.created_at, reviewed: p.reviewed_at, expires: p.access_expires_at,
  })));
  const exportStudents = async () => save("students", (await supabase.from("profiles").select("full_name,email,phone,whatsapp,created_at").order("created_at")).data ?? []);
  const exportAudit = async () => save("audit-logs", (await supabase.from("audit_logs").select("created_at,actor_id,action,entity_type,entity_id,new_data").order("created_at", { ascending: false }).limit(5000)).data ?? []);
  const exportRevenue = () => save("monthly-revenue", monthly.map(([month, v]) => ({ month, approved_payments: v.count, course_revenue: v.course, certificate_revenue: v.cert, total: v.course + v.cert })));
  const saveAds = async () => {
    const { error } = await supabase.from("site_settings").upsert({ key: "ad_videos", value: ads.trim(), updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else toast.success("Ad videos saved");
  };

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <h2 className="font-display text-xl">Excel / CSV export</h2>
        <p className="text-sm text-muted-foreground">Files open directly in Excel or Google Sheets.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={exportPayments}><Download className="h-4 w-4" /> Payments</Button>
          <Button variant="outline" onClick={() => void exportStudents()}><Download className="h-4 w-4" /> Students</Button>
          <Button variant="outline" onClick={() => void exportAudit()}><Download className="h-4 w-4" /> Audit logs</Button>
          <Button variant="outline" onClick={exportRevenue}><Download className="h-4 w-4" /> Monthly revenue</Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <h2 className="font-display text-xl">Monthly revenue (PKR)</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2">Month</th><th>Approved</th><th>Courses</th><th>Certificates</th><th>Total</th></tr></thead>
            <tbody>
              {monthly.map(([k, v]) => (
                <tr key={k} className="border-b border-border/60"><td className="py-2 font-medium">{k}</td><td>{v.count}</td><td>{v.course.toLocaleString()}</td><td>{v.cert.toLocaleString()}</td><td className="font-semibold">{(v.course + v.cert).toLocaleString()}</td></tr>
              ))}
              {!monthly.length && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">No approved payments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <h2 className="font-display text-xl">Free certificate ads</h2>
        <p className="text-sm text-muted-foreground">One video link per line (YouTube, Drive, Vimeo or .mp4). Students watch 10 ads × 1 minute for a free e-certificate.</p>
        <Textarea rows={6} className="mt-3" value={ads} onChange={(e) => setAds(e.target.value)} placeholder="https://youtu.be/..." />
        <Button className="mt-3" onClick={() => void saveAds()}><Save className="h-4 w-4" /> Save ads</Button>
      </div>
    </div>
  );
}
