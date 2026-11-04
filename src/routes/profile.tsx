import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  CheckCircle2,
  Gift,
  Hourglass,
  Loader2,
  Sparkles,
  Bell,
  XCircle,
} from "lucide-react";
import { Layout, WhatsAppIcon } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { SITE, formatPrice, statusLabel } from "@/lib/site";
import { useRealtimeQueries } from "@/hooks/useRealtimeQueries";
import { StudyPath } from "@/components/StudyPath";
import { BRAND as __B_emblem } from "@/lib/site";
const emblem = __B_emblem.emblem;

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "My Learning Dashboard — INSHIAQ SKILLS ACADEMY" },
      {
        name: "description",
        content:
          "Track your enrolled courses, lecture progress, payment status and free course access at INSHIAQ SKILLS ACADEMY.",
      },
      { property: "og:title", content: "My Learning Dashboard — INSHIAQ SKILLS ACADEMY" },
      { property: "og:description", content: "Your courses, progress and payment status." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, session, loading } = useAuth();
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: profile } = useQuery({
    enabled: !!user?.id,
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
      setPhone(profile.phone ?? "");
    }
  }, [profile]);

  const { data: enrollments } = useQuery({
    enabled: !!user?.id,
    queryKey: ["my-enrollments", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("enrollments")
        .select("*, courses(*)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: freeCourses } = useQuery({
    queryKey: ["free-courses"],
    queryFn: async () => {
      const { data } = await supabase
        .from("courses")
        .select("*")
        .eq("is_free", true)
        .eq("published", true)
        .order("sort_order");
      return data ?? [];
    },
  });

  const { data: progress } = useQuery({
    enabled: !!user?.id,
    queryKey: ["my-progress", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("lecture_progress")
        .select("course_id, lecture_id")
        .eq("user_id", user!.id);
      return data ?? [];
    },
  });

  const { data: lectureCounts } = useQuery({
    queryKey: ["lecture-counts", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("lectures").select("id, course_id");
      const map: Record<string, number> = {};
      (data ?? []).forEach((l) => {
        map[l.course_id] = (map[l.course_id] ?? 0) + 1;
      });
      return map;
    },
  });

  const { data: notifications } = useQuery({
    enabled: !!user?.id,
    queryKey: ["my-notifications", user?.id],
    queryFn: async () => (await supabase.from("notifications").select("*").eq("user_id", user?.id ?? "").order("created_at", { ascending: false })).data ?? [],
  });
  const { data: achievements } = useQuery({
    enabled: !!user?.id,
    queryKey: ["my-achievements", user?.id],
    queryFn: async () => {
      const uid = user?.id ?? "";
      const [q, c, cs] = await Promise.all([
        supabase.from("quiz_attempts").select("course_id, score_percent, passed, created_at").eq("user_id", uid).order("created_at", { ascending: false }),
        supabase.from("certificate_requests").select("course_id, status, certificate_no, created_at").eq("user_id", uid),
        supabase.from("courses").select("id, title, slug"),
      ]);
      const courseMap = new Map((cs.data ?? []).map((x) => [x.id, x]));
      const best = new Map<string, { score: number; passed: boolean }>();
      for (const a of q.data ?? []) {
        const prev = best.get(a.course_id);
        if (!prev || a.score_percent > prev.score) best.set(a.course_id, { score: a.score_percent, passed: a.passed });
      }
      const certs = new Map((c.data ?? []).map((r) => [r.course_id, r]));
      return [...best.entries()].map(([id, b]) => ({ course: courseMap.get(id), ...b, cert: certs.get(id) }));
    },
  });
  useRealtimeQueries(["enrollments", "lecture_progress", "notifications", "quiz_attempts", "certificate_requests"], [["my-enrollments", user?.id], ["my-progress", user?.id], ["my-notifications", user?.id], ["my-achievements", user?.id]]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim().slice(0, 80), phone: phone.trim().slice(0, 30) })
      .eq("id", user.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Profile updated");
      void qc.invalidateQueries({ queryKey: ["profile"] });
    }
  };

  if (loading) {
    return (
      <Layout>
        <p className="py-24 text-center text-muted-foreground">Loading your dashboard...</p>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="font-display text-3xl">Your learning dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            Sign in to see your courses, progress and payment status.
          </p>
          <Button asChild className="mt-6">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  const progressByCourse = (progress ?? []).reduce<Record<string, number>>((acc, p) => {
    acc[p.course_id] = (acc[p.course_id] ?? 0) + 1;
    return acc;
  }, {});

  const approved = (enrollments ?? []).filter((e) => e.status === "approved");
  const doneLectures = progress?.length ?? 0;

  return (
    <Layout>
      <section className="relative overflow-hidden bg-brand py-14 text-primary-foreground">
        <div className="mx-auto w-full max-w-6xl px-4">
          <img src={emblem.url} alt="" className="mb-4 h-12 w-12 object-contain" />
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">
            My dashboard
          </p>
          <h1 className="mt-3 font-display text-4xl">
            {profile?.full_name || user.email?.split("@")[0]}
          </h1>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Enrolled courses", value: approved.length },
              { label: "Lectures completed", value: doneLectures },
              { label: "Free courses open", value: freeCourses?.length ?? 0 },
            ].map((s) => (
              <div
                key={s.label}
                className="border-l-2 border-gold bg-primary-foreground/10 px-4 py-3"
              >
                <p className="font-display text-3xl text-gold">{s.value}</p>
                <p className="text-xs uppercase tracking-wide text-primary-foreground/75">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <h2 className="font-display text-2xl">My courses</h2>
          {!enrollments?.length && (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              You have not enrolled in any paid course yet.{" "}
              <Link to="/courses" className="text-primary underline">
                Browse courses
              </Link>
            </p>
          )}
          {enrollments?.map((e) => {
            const c = e.courses;
            const total = c ? (lectureCounts?.[c.id] ?? 0) : 0;
            const done = c ? (progressByCourse[c.id] ?? 0) : 0;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return (
              <div
                key={e.id}
                className="rounded-md border border-border bg-card p-5 shadow-soft transition-shadow hover:shadow-lift"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl">{c?.title ?? "Course"}</h3>
                    <p className="text-sm text-muted-foreground">
                      {c?.is_free ? "Free course · PKR 0" : `${formatPrice(e.amount, false)} · ${e.payment_method_name ?? "Manual payment"}`}
                    </p>
                  </div>
                  <Badge
                    variant={
                      e.status === "approved"
                        ? "default"
                        : e.status === "rejected"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {e.status === "approved" && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {e.status === "pending" && <Hourglass className="h-3.5 w-3.5" />}
                    {e.status === "rejected" && <XCircle className="h-3.5 w-3.5" />}
                    {c?.is_free ? "Free access" : statusLabel(e.status)}
                  </Badge>
                </div>

                {e.admin_message && (
                  <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                    {e.admin_message}
                  </p>
                )}

                {e.status === "approved" && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {done} of {total} lectures completed
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <Progress value={pct} className="mt-2" />
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {c && (
                    <Button asChild size="sm" variant={e.status === "approved" ? "default" : "outline"}>
                      <Link to="/courses/$slug" params={{ slug: c.slug }}>
                        {e.status === "approved" ? "Continue learning" : "View course"}
                      </Link>
                    </Button>
                  )}
                  {c && (c.is_free || e.status !== "approved") && (
                    <Button asChild size="sm" variant="secondary">
                      <Link to="/payment/$slug" params={{ slug: c.slug }}>
                        {c.is_free ? "Fee voucher" : e.status === "rejected" ? "Resubmit payment" : "Payment status"}
                      </Link>
                    </Button>
                  )}
                  {e.status === "approved" && (
                    <a
                      href={SITE.whatsapp}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-accent"
                    >
                      <WhatsAppIcon className="h-4 w-4 text-success" /> Live training channel
                    </a>
                  )}
                </div>
              </div>
            );
          })}

          <div className="rounded-md border border-border bg-card p-5">
            <h3 className="font-display text-xl">Quiz results &amp; certificates</h3>
            {!achievements?.length ? (
              <p className="mt-2 text-sm text-muted-foreground">Course mukammal karke final quiz dein — results yahan nazar aayenge.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {achievements.map((a, i) => (
                  <li key={a.course?.id ?? i} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-sm last:border-0">
                    <div>
                      <p className="font-semibold">{a.course?.title ?? "Course"}</p>
                      <p className={a.passed ? "text-success" : "text-destructive"}>
                        Best score {a.score} % · {a.passed ? "Passed" : "Not passed (70% chahiye)"}
                      </p>
                      {a.cert && (
                        <p className="text-xs text-muted-foreground">
                          Certificate: {a.cert.status}{a.cert.certificate_no ? ` · ${a.cert.certificate_no}` : ""}
                        </p>
                      )}
                    </div>
                    {a.course && (
                      <Button asChild size="sm" variant="outline">
                        <Link to="/quiz/$slug" params={{ slug: a.course.slug }}>
                          {a.passed ? "Certificate" : "Retry quiz"}
                        </Link>
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-md border border-gold/40 bg-gold/10 p-5">
            <h3 className="inline-flex items-center gap-2 font-display text-xl">
              <Gift className="h-5 w-5 text-gold-foreground" /> My freebie access
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              These courses are unlocked for every registered student.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {freeCourses?.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/courses/$slug"
                    params={{ slug: c.slug }}
                    className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-accent"
                  >
                    <BookOpen className="h-4 w-4 text-primary" /> {c.title}
                  </Link>
                </li>
              ))}
              {!freeCourses?.length && (
                <li className="text-sm text-muted-foreground">Free courses coming soon.</li>
              )}
            </ul>
          </div>

          <div className="rounded-md border border-border bg-card p-5 shadow-soft">
            <h3 className="inline-flex items-center gap-2 font-display text-xl"><Bell className="h-5 w-5 text-primary" /> Approval &amp; notification history</h3>
            <div className="mt-4 space-y-3">
              {notifications?.map((notification) => <div key={notification.id} className="border-l-2 border-primary pl-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{notification.title}</p><Badge variant="secondary">{notification.channel}: {notification.delivery_status}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{notification.message}</p><time className="mt-1 block text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleString()}</time></div>)}
              {!notifications?.length && <p className="text-sm text-muted-foreground">Payment decisions, receipts and WhatsApp invite updates will appear here.</p>}
            </div>
          </div>
        </div>

        <aside className="h-fit space-y-4 rounded-md border-t-2 border-gold bg-card p-6 shadow-soft">
          <h2 className="inline-flex items-center gap-2 font-display text-xl">
            <Sparkles className="h-4 w-4 text-gold" /> Account details
          </h2>
          <div>
            <Label htmlFor="name">Full name</Label>
            <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={user.email ?? ""} disabled />
          </div>
          <div>
            <Label htmlFor="phone">WhatsApp number</Label>
            <Input
              id="phone"
              value={phone}
              placeholder="03xx xxxxxxx"
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Button className="w-full" disabled={saving} onClick={() => void saveProfile()}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
          </Button>

          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
            <p className="font-medium">Sign-in activity</p>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              <li>Last sign-in: {user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : "—"}</li>
              <li>Account created: {user.created_at ? new Date(user.created_at).toLocaleString() : "—"}</li>
              <li>Sign-in method: {user.app_metadata?.provider ?? "email"}</li>
              <li>
                Session expires:{" "}
                {session?.expires_at ? new Date(session.expires_at * 1000).toLocaleString() : "—"}
              </li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Passwords are never shown to anyone, including admins.</p>
          </div>
        </aside>
      </div>
      <StudyPath />
    </Layout>
  );
}
