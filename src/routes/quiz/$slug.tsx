import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Award, CheckCircle2, Loader2, LockKeyhole, Truck, Upload, XCircle } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getQuiz, submitQuiz, PASS_PERCENT } from "@/lib/quiz.functions";
import { formatPrice } from "@/lib/site";
import { FreeCertificate } from "@/components/FreeCertificate";
import { deliverySettings } from "@/lib/certificate-settings";

export const Route = createFileRoute("/quiz/$slug")({
  head: () => ({
    meta: [
      { title: "Final Quiz & Certificate — INSHIAQ SKILLS ACADEMY" },
      { name: "description", content: "Pass the final course quiz with 70% and apply for your INSHIAQ certificate with home delivery." },
      { property: "og:title", content: "Final Quiz & Certificate — INSHIAQ SKILLS ACADEMY" },
      { property: "og:description", content: "Take the course quiz and apply for your certificate." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuizPage,
});

function QuizPage() {
  const { slug } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const loadQuiz = useServerFn(getQuiz);
  const sendQuiz = useServerFn(submitQuiz);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  const { data: course } = useQuery({
    queryKey: ["course", slug],
    queryFn: async () => (await supabase.from("courses").select("*").eq("slug", slug).maybeSingle()).data,
  });
  const quiz = useQuery({
    enabled: !!course?.id && !!user,
    queryKey: ["quiz", course?.id],
    retry: false,
    queryFn: () => { if (!course) throw new Error("Course not found"); return loadQuiz({ data: { courseId: course.id } }); },
  });
  const { data: attempts } = useQuery({
    enabled: !!course?.id && !!user,
    queryKey: ["quiz-attempts", course?.id, user?.id],
    queryFn: async () => {
      if (!course || !user) return [];
      return (await supabase.from("quiz_attempts").select("*").eq("course_id", course.id).eq("user_id", user.id).order("created_at", { ascending: false })).data ?? [];
    },
  });
  const best = attempts?.reduce((m, a) => Math.max(m, a.score_percent), 0) ?? 0;
  const passed = !!attempts?.some((a) => a.passed);

  const submit = async () => {
    if (!course || !quiz.data) return;
    if (Object.keys(answers).length < quiz.data.length) { toast.error("Please answer every question."); return; }
    setSubmitting(true);
    try {
      const r = await sendQuiz({ data: { courseId: course.id, answers } });
      if (r.passed) toast.success(`Passed with ${r.score}%!`); else toast.error(`You scored ${r.score}%. ${PASS_PERCENT}% needed — try again.`);
      setAnswers({});
      await qc.invalidateQueries({ queryKey: ["quiz-attempts"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not submit quiz");
    } finally { setSubmitting(false); }
  };

  if (!user) {
    return <Layout><div className="py-24 text-center"><h1 className="font-display text-2xl">Sign in to take the quiz</h1><Button asChild className="mt-4"><Link to="/auth" search={{ mode: "signup" }}>Sign in</Link></Button></div></Layout>;
  }

  return (
    <Layout>
      <section className="bg-brand py-12 text-primary-foreground">
        <div className="mx-auto max-w-4xl px-4">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">Final assessment</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl">{course?.title ?? "Course"} — Quiz</h1>
          <p className="mt-2 text-primary-foreground/80">Score {PASS_PERCENT}% or more to pass and apply for your certificate.</p>
          {!!attempts?.length && <p className="mt-3 text-sm">Best score: <span className="font-semibold text-gold">{best}%</span> {passed && <Badge className="ml-2" variant="secondary">Passed</Badge>}</p>}
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
        {passed && course ? (
          <>
            <FreeCertificate courseId={course.id} />
            <CertificateApply courseId={course.id} userId={user.id} score={best} />
          </>
        ) : quiz.isLoading ? (
          <p className="text-muted-foreground">Loading quiz…</p>
        ) : quiz.error ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center">
            <p className="text-muted-foreground">{(quiz.error as Error).message}</p>
            <Button asChild variant="outline" className="mt-4"><Link to="/courses/$slug" params={{ slug }}>Back to course</Link></Button>
          </div>
        ) : !quiz.data?.length ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">The quiz for this course will be added soon.</p>
        ) : (
          <>
            {quiz.data.map((q, i) => (
              <div key={q.id} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
                <p className="font-medium"><span className="mr-2 text-muted-foreground">Q{i + 1}.</span>{q.question}</p>
                <div className="mt-3 grid gap-2">
                  {q.options.map((opt, oi) => (
                    <Button variant="outline" key={oi} type="button" onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                      className={`rounded-lg border px-4 py-2 text-left text-sm transition-colors ${answers[q.id] === oi ? "border-primary bg-accent font-medium" : "border-border hover:bg-muted"}`}>
                      {opt}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            <Button className="w-full" size="lg" disabled={submitting} onClick={() => void submit()}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Submit quiz
            </Button>
          </>
        )}
      </div>
    </Layout>
  );
}

function CertificateApply({ courseId, userId, score }: { courseId: string; userId: string; score: number }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ full_name: "", phone: "", address: "", city: "", transaction_id: "" });
  const [methodName, setMethodName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [paymentTiming, setPaymentTiming] = useState<"advance" | "cod">("advance");
  const deliveryQuery = useQuery({
    queryKey: ["certificate-delivery"],
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("value").eq("key", "certificate_delivery").maybeSingle();
      if (error) throw error;
      return deliverySettings(data?.value);
    },
  });
  const delivery = deliveryQuery.data ?? deliverySettings(null);

  const { data: request } = useQuery({
    queryKey: ["cert-request", courseId, userId],
    queryFn: async () => (await supabase.from("certificate_requests").select("*").eq("course_id", courseId).eq("user_id", userId).maybeSingle()).data,
  });
  const { data: methods } = useQuery({
    queryKey: ["payment-methods"],
    queryFn: async () => (await supabase.from("payment_methods").select("*").eq("is_active", true).order("sort_order")).data ?? [],
  });

  const save = async () => {
    if (!delivery.enabled || !deliveryQuery.data) { toast.error("Home delivery is not available yet."); return; }
    if (form.full_name.trim().length < 3 || form.phone.trim().length < 10 || form.address.trim().length < 8 || form.city.trim().length < 2) {
      toast.error("Please fill name, phone, full address and city."); return;
    }
    if (paymentTiming === "advance" && (!methodName || form.transaction_id.trim().length < 4 || (!file && !request?.proof_url))) {
      toast.error("Select payment method, enter TRX ID and upload screenshot."); return;
    }
    setSaving(true);
    try {
      let proof = request?.proof_url ?? null;
      if (file && paymentTiming === "advance") {
        const path = `${userId}/certificate-${courseId}-${Date.now()}.${file.name.split(".").pop() ?? "jpg"}`;
        const { error } = await supabase.storage.from("payment-proofs").upload(path, file, { upsert: true });
        if (error) throw error;
        proof = path;
      }
      const payload = {
        full_name: form.full_name.trim(), phone: form.phone.trim(), address: form.address.trim(), city: form.city.trim(),
        transaction_id: paymentTiming === "advance" ? form.transaction_id.trim() : null, payment_method_name: paymentTiming === "advance" ? methodName : "Cash on delivery", proof_url: paymentTiming === "advance" ? proof : null, status: "pending", payment_timing: paymentTiming,
      };
      const { error } = request
        ? await supabase.from("certificate_requests").update(payload).eq("id", request.id)
        : await supabase.from("certificate_requests").insert({ ...payload, user_id: userId, course_id: courseId });
      if (error) throw error;
      toast.success("Certificate request sent to admin");
      await qc.invalidateQueries({ queryKey: ["cert-request"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not submit request");
    } finally { setSaving(false); }
  };

  if (request && request.status !== "rejected") {
    return (
      <div className="rounded-2xl border-2 border-gold/60 bg-card p-6 text-center shadow-lift">
        <Award className="mx-auto h-12 w-12 text-gold" />
        <h2 className="mt-3 font-display text-2xl">Certificate request {request.status === "pending" ? "under review" : request.status}</h2>
        {request.certificate_no && <p className="mt-2 font-mono text-sm">Certificate No: {request.certificate_no}</p>}
        <p className="mt-2 text-sm text-muted-foreground">
          {request.admin_message ?? (request.status === "delivered" ? "Your certificate has been dispatched to your address." : "Admin will review your request and arrange home delivery.")}
        </p>
        <p className="mt-3 inline-flex items-center gap-2 text-sm"><Truck className="h-4 w-4" /> {request.address}, {request.city}</p>
      </div>
    );
  }

  if (!delivery.enabled) return (
    <section className="space-y-3 border-t border-border py-6">
      <div className="flex flex-wrap items-center gap-2"><Truck className="h-6 w-6 text-gold" /><h2 className="font-display text-2xl">Home-delivery certificate</h2><Badge variant="secondary">{delivery.message}</Badge></div>
      <p className="text-sm text-muted-foreground">{formatPrice(delivery.fee, false)} including home delivery · Advance payment or cash to the rider.</p>
      <Button disabled variant="outline"><LockKeyhole className="h-4 w-4" /> Home delivery locked</Button>
    </section>
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-lift">
      <div className="flex flex-wrap items-center gap-3">
        <CheckCircle2 className="h-8 w-8 text-success" />
        <div>
          <h2 className="font-display text-2xl">You passed with {score}%</h2>
          <p className="text-sm text-muted-foreground">Apply for your INSHIAQ certificate — fee {formatPrice(delivery.fee, false)} including home delivery.</p>
        </div>
      </div>
      {request?.status === "rejected" && (
        <p className="mt-4 inline-flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"><XCircle className="h-4 w-4" /> {request.admin_message ?? "Previous request was rejected. Please resubmit."}</p>
      )}
      <fieldset className="mt-5 flex flex-wrap gap-4"><legend className="mb-2 text-sm font-medium">Payment choice</legend>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="certificate-payment" checked={paymentTiming === "advance"} onChange={() => setPaymentTiming("advance")} /> Pay now</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="certificate-payment" checked={paymentTiming === "cod"} onChange={() => setPaymentTiming("cod")} /> Pay rider on delivery</label>
      </fieldset>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><Label>Name on certificate</Label><Input maxLength={120} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
        <div><Label>Phone / WhatsApp</Label><Input maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div className="sm:col-span-2"><Label>Delivery address</Label><Textarea rows={2} maxLength={500} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
        <div><Label>City</Label><Input maxLength={80} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
        {paymentTiming === "advance" && <>
        <div>
          <Label>Payment method</Label>
          <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={methodName} onChange={(e) => setMethodName(e.target.value)}>
            <option value="">Select…</option>
            {methods?.map((m) => <option key={m.id} value={m.name}>{m.name}{m.account_number ? ` — ${m.account_number}` : ""}</option>)}
          </select>
        </div>
        <div><Label>Transaction ID</Label><Input maxLength={80} value={form.transaction_id} onChange={(e) => setForm({ ...form, transaction_id: e.target.value })} /></div>
        <div>
          <Label htmlFor="cert-proof">Payment screenshot</Label>
          <label htmlFor="cert-proof" className="mt-1 flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 text-sm text-muted-foreground hover:bg-accent">
            <Upload className="h-4 w-4" /> {file?.name ?? "Upload image"}
          </label>
          <input id="cert-proof" type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        </>}
      </div>
      <Button className="mt-6 w-full" disabled={saving} onClick={() => void save()}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />} {paymentTiming === "cod" ? `Apply — ${formatPrice(delivery.fee, false)} on delivery` : `Submit payment & apply — ${formatPrice(delivery.fee, false)}`}
      </Button>
    </div>
  );
}
