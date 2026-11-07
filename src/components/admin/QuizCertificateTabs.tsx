import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useDraftForm } from "@/hooks/useDraftForm";
type DraftQ = { question: string; options: string[]; correctIndex: number };
import { Check, ExternalLink, Loader2, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { aiGenerateQuiz } from "@/lib/quiz-ai.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeQueries } from "@/hooks/useRealtimeQueries";
import { formatPrice } from "@/lib/site";
import { CertificateSettings } from "@/components/admin/CertificateSettings";

const selectCls = "h-9 rounded-md border border-input bg-background px-3 text-sm";

export function QuizTab() {
  const qc = useQueryClient();
  const [courseId, setCourseId] = useState("");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correct, setCorrect] = useState(0);
  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [aiCount, setAiCount] = useState(10);
  const [aiNote, setAiNote] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [approving, setApproving] = useState(false);
  const [draft, setDraft, discardDraft] = useDraftForm<{ courseId: string; items: DraftQ[] }>("ai-quiz");
  const generateQuiz = useServerFn(aiGenerateQuiz);

  const { data: courses } = useQuery({
    queryKey: ["admin-course-list"],
    queryFn: async () => (await supabase.from("courses").select("id,title").order("sort_order")).data ?? [],
  });
  const { data: questions } = useQuery({
    enabled: !!courseId,
    queryKey: ["admin-quiz", courseId],
    queryFn: async () => (await supabase.from("quiz_questions").select("*").eq("course_id", courseId).order("sort_order")).data ?? [],
  });

  const add = async () => {
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (!courseId || question.trim().length < 3 || opts.length < 2 || !options[correct]?.trim()) {
      toast.error("Select course, write question, at least 2 options and mark the correct one."); return;
    }
    const correctOption = options[correct]?.trim();
    if (!correctOption) return;
    const cleanCorrect = opts.indexOf(correctOption);
    const { error } = await supabase.from("quiz_questions").insert({
      course_id: courseId, question: question.trim(), options: opts, correct_index: cleanCorrect, sort_order: questions?.length ?? 0,
    });
    if (error) { toast.error(error.message); return; }
    setQuestion(""); setOptions(["", "", "", ""]); setCorrect(0);
    toast.success("Question added");
    await qc.invalidateQueries({ queryKey: ["admin-quiz", courseId] });
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("quiz_questions").delete().eq("id", id);
    if (error) toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["admin-quiz", courseId] });
  };

  const runAi = async () => {
    if (!courseId) { toast.error("Pehle course select karein."); return; }
    setAiBusy(true);
    try {
      const generated = await generateQuiz({ data: { courseId, count: aiCount, instructions: aiNote } });
      setDraft({ courseId, items: generated });
      toast.success(`AI ne ${generated.length} sawal draft mein rakh diye. Review kar ke approve karein.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI quiz nahi bana saka");
    } finally { setAiBusy(false); }
  };

  const draftItems = draft && draft.courseId === courseId ? draft.items : [];
  const editDraft = (i: number, patch: Partial<DraftQ>) =>
    setDraft((d) => (d ? { ...d, items: d.items.map((q, j) => (j === i ? { ...q, ...patch } : q)) } : d));
  const approveDraft = async () => {
    const clean = draftItems
      .map((q) => {
        const opts = q.options.map((o) => o.trim());
        const correctText = opts[q.correctIndex];
        const kept = opts.filter(Boolean);
        return { question: q.question.trim(), options: kept, correct_index: correctText ? kept.indexOf(correctText) : -1 };
      })
      .filter((q) => q.question.length >= 3 && q.options.length >= 2 && q.correct_index >= 0);
    if (!clean.length) { toast.error("Koi valid sawal nahi hai."); return; }
    setApproving(true);
    const start = questions?.length ?? 0;
    const { error } = await supabase.from("quiz_questions").insert(
      clean.map((q, i) => ({ ...q, course_id: courseId, sort_order: start + i })),
    );
    setApproving(false);
    if (error) { toast.error(error.message); return; }
    discardDraft();
    toast.success(`${clean.length} sawal approve ho gaye — ab students ko nazar aayenge.`);
    await qc.invalidateQueries({ queryKey: ["admin-quiz", courseId] });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <select className={`${selectCls} w-full`} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">Select course…</option>
          {courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <Button variant={mode === "manual" ? "default" : "outline"} onClick={() => setMode("manual")}><Pencil className="h-4 w-4" /> Manually add quiz</Button>
          <Button variant={mode === "ai" ? "default" : "outline"} onClick={() => setMode("ai")}><Sparkles className="h-4 w-4" /> AI add quiz</Button>
        </div>
      </div>
      {mode === "ai" ? (
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <p className="text-sm text-muted-foreground">AI course ke title, description aur lectures dekh kar khud MCQ sawal aur sahi jawab bana dega. Baad mein aap koi bhi sawal delete kar sakte hain.</p>
        <label className="block text-sm">Kitne sawal?
          <Input type="number" min={3} max={25} value={aiCount} onChange={(e) => setAiCount(Math.min(25, Math.max(3, Number(e.target.value) || 10)))} />
        </label>
        <Textarea rows={2} maxLength={500} placeholder="Extra hidayat (optional), e.g. Urdu mein sawal, practical sawal zyada" value={aiNote} onChange={(e) => setAiNote(e.target.value)} />
        <Button disabled={aiBusy || !courseId} onClick={() => void runAi()}>
          {aiBusy ? <><Loader2 className="h-4 w-4 animate-spin" /> AI quiz bana raha hai…</> : <><Sparkles className="h-4 w-4" /> Generate with AI</>}
        </Button>
        {draftItems.length > 0 && (
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">Draft — {draftItems.length} sawal <Badge variant="secondary">Students ko abhi nazar nahi aate</Badge></p>
            </div>
            {draftItems.map((q, i) => (
              <div key={i} data-testid="draft-question" className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-start gap-2">
                  <Textarea rows={2} maxLength={1000} value={q.question} onChange={(e) => editDraft(i, { question: e.target.value })} aria-label={`Draft question ${i + 1}`} />
                  <Button size="sm" variant="ghost" aria-label="Remove draft question"
                    onClick={() => setDraft((d) => (d ? { ...d, items: d.items.filter((_, j) => j !== i) } : d))}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, oi) => (
                    <label key={oi} className="flex items-center gap-2 text-sm">
                      <input type="radio" name={`draft-${i}`} checked={q.correctIndex === oi} onChange={() => editDraft(i, { correctIndex: oi })} aria-label={`Draft ${i + 1} option ${oi + 1} correct`} />
                      <Input maxLength={300} value={o} onChange={(e) => editDraft(i, { options: q.options.map((x, j) => (j === oi ? e.target.value : x)) })} />
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button disabled={approving} onClick={() => void approveDraft()}><Check className="h-4 w-4" /> Approve & publish</Button>
              <Button variant="outline" onClick={discardDraft}>Discard draft</Button>
            </div>
          </div>
        )}
      </div>
      ) : (
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <Textarea rows={2} maxLength={1000} placeholder="Question" value={question} onChange={(e) => setQuestion(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o, i) => (
            <label key={i} className="flex items-center gap-2 text-sm">
              <input type="radio" name="correct" checked={correct === i} onChange={() => setCorrect(i)} aria-label={`Option ${i + 1} is correct`} />
              <Input maxLength={300} placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Select the circle next to the correct answer. Students need 70% to pass.</p>
        <Button onClick={() => void add()}><Plus className="h-4 w-4" /> Add question</Button>
      </div>
      )}
      {courseId && (
        <div className="space-y-3">
          {!questions?.length && <p className="text-sm text-muted-foreground">No questions for this course yet.</p>}
          {questions?.map((q, i) => (
            <div key={q.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">Q{i + 1}. {q.question}</p>
                <Button size="sm" variant="ghost" onClick={() => void remove(q.id)} aria-label="Delete question"><Trash2 className="h-4 w-4" /></Button>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {((q.options as string[]) ?? []).map((o, oi) => (
                  <li key={oi} className={oi === q.correct_index ? "font-semibold text-success" : "text-muted-foreground"}>{oi === q.correct_index ? "✓ " : "• "}{o}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CertificatesTab() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<Record<string, string>>({});
  const { data } = useQuery({
    queryKey: ["admin-certificates"],
    queryFn: async () =>
      (await supabase.from("certificate_requests").select("*, courses(title), profiles:user_id(email)").order("created_at", { ascending: false })).data ?? [],
  });
  useRealtimeQueries(["certificate_requests"], [["admin-certificates"]]);

  const openProof = async (path: string) => {
    const { data: signed } = await supabase.storage.from("payment-proofs").createSignedUrl(path, 300);
    if (signed) window.open(signed.signedUrl, "_blank"); else toast.error("Could not open proof");
  };
  const setStatus = async (id: string, status: "approved" | "rejected" | "delivered") => {
    const { error } = await supabase.from("certificate_requests").update({ status, admin_message: msg[id]?.trim() || null }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Marked ${status}`);
    await qc.invalidateQueries({ queryKey: ["admin-certificates"] });
  };

  return (
    <div className="space-y-4">
      <CertificateSettings />
      {!data?.length && <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No certificate requests yet.</p>}
      {data?.map((r) => (
        <div key={r.id} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg">{r.full_name} — {r.courses?.title}</h3>
              <p className="text-sm text-muted-foreground">{(r.profiles as { email?: string } | null)?.email} · {r.phone} · Score {r.score_percent ?? "—"}%</p>
              <p className="mt-1 text-sm">{r.address}, {r.city}</p>
              <p className="mt-1 text-sm">{formatPrice(r.amount, false)} · {r.payment_method_name ?? "—"} · TRX <span className="font-mono">{r.transaction_id ?? "—"}</span></p>
              {r.certificate_no && <p className="mt-1 font-mono text-sm font-semibold">{r.certificate_no}</p>}
            </div>
            <Badge variant={r.status === "rejected" ? "destructive" : r.status === "pending" ? "secondary" : "default"}>{r.status}</Badge>
          </div>
          <Textarea className="mt-3" rows={2} maxLength={500} placeholder="Message for student (optional), e.g. courier tracking number"
            value={msg[r.id] ?? ""} onChange={(e) => setMsg((m) => ({ ...m, [r.id]: e.target.value }))} />
          <div className="mt-3 flex flex-wrap gap-2">
            {r.proof_url && <Button size="sm" variant="outline" onClick={() => { if (r.proof_url) void openProof(r.proof_url); }}><ExternalLink className="h-4 w-4" /> View proof</Button>}
            <Button size="sm" onClick={() => void setStatus(r.id, "approved")}>{r.payment_timing === "cod" ? "Approve COD request" : "Approve payment"}</Button>
            <Button size="sm" variant="secondary" onClick={() => void setStatus(r.id, "delivered")}>Mark delivered</Button>
            <Button size="sm" variant="destructive" onClick={() => void setStatus(r.id, "rejected")}>Reject</Button>
          </div>
        </div>
      ))}
    </div>
  );
}
