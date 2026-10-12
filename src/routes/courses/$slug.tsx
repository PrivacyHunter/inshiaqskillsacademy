import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileDown,
  Hourglass,
  Lock,
  PlayCircle,
  Signal,
  XCircle,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatPrice } from "@/lib/site";
import { useRealtimeQueries } from "@/hooks/useRealtimeQueries";
import { useState } from "react";
import { WatermarkPlayer } from "@/components/WatermarkPlayer";
import { hasPaidApproval } from "@/lib/course-billing";

export const Route = createFileRoute("/courses/$slug")({
  head: ({ params }) => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: `${params.slug.replace(/-/g, " ")} — INSHIAQ SKILLS ACADEMY` },
      {
        name: "description",
        content: `Course details, lectures and enrollment for ${params.slug.replace(/-/g, " ")} at INSHIAQ SKILLS ACADEMY.`,
      },
      { property: "og:title", content: `Course — INSHIAQ SKILLS ACADEMY` },
      { property: "og:description", content: "Course details, lectures and enrollment." },
    ],
  }),
  component: CourseDetail,
});

function CourseDetail() {
  const { slug } = Route.useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [playing, setPlaying] = useState<{ id: string; title: string; video_url: string | null; course_id: string } | null>(null);

  const { data: course, isLoading } = useQuery({
    queryKey: ["course", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: lectures } = useQuery({
    enabled: !!course?.id,
    queryKey: ["lectures", course?.id, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lectures")
        .select("*")
        .eq("course_id", course!.id)
        .order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: enrollment } = useQuery({
    enabled: !!course?.id && !!user?.id,
    queryKey: ["enrollment", course?.id, user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("enrollments")
        .select("*")
        .eq("course_id", course!.id)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const { data: progress } = useQuery({
    enabled: !!course?.id && !!user?.id,
    queryKey: ["progress", course?.id, user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("lecture_progress")
        .select("lecture_id")
        .eq("user_id", user!.id)
        .eq("course_id", course!.id);
      return (data ?? []).map((r) => r.lecture_id);
    },
  });
  useRealtimeQueries(["courses", "lectures", "lecture_progress", "enrollments"], [["course", slug], ["lectures", course?.id, user?.id], ["progress", course?.id, user?.id], ["enrollment", course?.id, user?.id]]);

  const toggleDone = async (lectureId: string, done: boolean) => {
    if (!user || !course) return;
    if (done) {
      await supabase
        .from("lecture_progress")
        .delete()
        .eq("user_id", user.id)
        .eq("lecture_id", lectureId);
    } else {
      await supabase
        .from("lecture_progress")
        .insert({ user_id: user.id, course_id: course.id, lecture_id: lectureId });
    }
    await qc.invalidateQueries({ queryKey: ["progress"] });
  };

  if (isLoading) {
    return (
      <Layout>
        <p className="py-24 text-center text-muted-foreground">Loading course...</p>
      </Layout>
    );
  }

  if (!course) {
    return (
      <Layout>
        <div className="py-24 text-center">
          <h1 className="text-2xl font-semibold text-foreground">Course not found</h1>
          <Button asChild className="mt-4">
            <Link to="/courses">Back to courses</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  const hasAccess =
    isAdmin || course.is_free || hasPaidApproval(enrollment);
  const doneCount = (lectures ?? []).filter((l) => progress?.includes(l.id)).length;
  const modules: [string, { lecture: NonNullable<typeof lectures>[number]; index: number }[]][] = [];
  (lectures ?? []).forEach((lecture, index) => {
    const name = lecture.module_title?.trim() || "Course classes";
    const last = modules[modules.length - 1];
    if (last && last[0] === name) last[1].push({ lecture, index });
    else modules.push([name, [{ lecture, index }]]);
  });

  return (
    <Layout>
      <section className="border-b border-border bg-soft">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant={course.is_free ? "secondary" : "default"}>
                {formatPrice(course.price, course.is_free)}
              </Badge>
              {course.category && <span className="rounded-full bg-muted px-2 py-1">{course.category}</span>}
              {course.level && (
                <span className="inline-flex items-center gap-1">
                  <Signal className="h-3 w-3" /> {course.level}
                </span>
              )}
              {course.duration && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {course.duration}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-4xl font-bold text-foreground">{course.title}</h1>
            {course.short_description && (
              <p className="mt-3 text-lg text-muted-foreground">{course.short_description}</p>
            )}
            {course.description && (
              <p className="mt-4 whitespace-pre-line text-foreground/90">{course.description}</p>
            )}
            <p className="mt-4 text-sm text-muted-foreground">
              Instructor: <span className="text-foreground">{course.instructor}</span> · Language:{" "}
              {course.language}
            </p>
          </div>

          <aside className="h-fit rounded-xl border border-border bg-card p-6 shadow-lift">
            <div className="aspect-video overflow-hidden rounded-lg bg-brand">
              {course.thumbnail_url ? (
                <img
                  src={course.thumbnail_url}
                  alt={course.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <BookOpen className="h-10 w-10 text-primary-foreground/70" />
                </div>
              )}
            </div>

            <p className="mt-4 text-3xl font-bold text-foreground">
              {formatPrice(course.price, course.is_free)}
            </p>

            {hasAccess ? (
              <p className="mt-4 inline-flex items-center gap-2 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
                <CheckCircle2 className="h-4 w-4" /> You have full access
              </p>
            ) : enrollment?.status === "pending" ? (
              <p className="mt-4 inline-flex items-center gap-2 rounded-md bg-warning/15 px-3 py-2 text-sm text-warning-foreground">
                <Hourglass className="h-4 w-4" /> Payment under review
              </p>
            ) : enrollment?.status === "rejected" ? (
              <div className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <p className="inline-flex items-center gap-2 font-medium">
                  <XCircle className="h-4 w-4" /> Payment not approved
                </p>
                {enrollment.admin_message && <p className="mt-1">{enrollment.admin_message}</p>}
              </div>
            ) : null}

            <div className="mt-5">
              {course.is_free ? (
                user ? (
                  <Button className="w-full" onClick={() => void navigate({ to: "/payment/$slug", params: { slug: course.slug } })}>
                    {enrollment?.challan_no ? "View free fee voucher" : "Enroll free — get challan"}
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    onClick={() =>
                      void navigate({ to: "/auth", search: { mode: "signup" } })
                    }
                  >
                    Sign up to watch free
                  </Button>
                )
              ) : hasAccess ? (
                <Button className="w-full" disabled>
                  Enrolled
                </Button>
              ) : (
                <Button
                  className="w-full"
                  onClick={() =>
                    user
                      ? void navigate({ to: "/payment/$slug", params: { slug: course.slug } })
                      : void navigate({ to: "/auth", search: { mode: "signup" } })
                  }
                >
                  {enrollment?.status === "pending" ? "View payment status" : "Enroll & pay"}
                </Button>
              )}
            </div>
          </aside>
        </div>
      </section>

      <section className="mx-auto w-full max-w-4xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-bold text-foreground">Course content</h2>
          {hasAccess && !!lectures?.length && (
            <div className="min-w-[200px] text-sm text-muted-foreground">
              {doneCount}/{lectures.length} completed
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-gold" style={{ width: `${(doneCount / lectures.length) * 100}%` }} />
              </div>
            </div>
          )}
        </div>
        {user && hasAccess && !!lectures?.length && doneCount === lectures.length && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-gold/60 bg-card p-5 shadow-lift">
            <div>
              <p className="font-display text-lg">Course completed — take the final quiz</p>
              <p className="text-sm text-muted-foreground">Score 70% or more to apply for your INSHIAQ certificate.</p>
            </div>
            <Button asChild><Link to="/quiz/$slug" params={{ slug: course.slug }}>Start quiz</Link></Button>
          </div>
        )}
        {!lectures?.length ? (
          <p className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {hasAccess
              ? "Lectures will be added soon."
              : "Lectures are locked. Enroll to unlock the full course."}
          </p>
        ) : (
          <div className="mt-6 space-y-8">
            {modules.map(([moduleName, items]) => (
              <div key={moduleName}>
                <h3 className="mb-3 border-l-4 border-gold pl-3 font-display text-lg text-foreground">{moduleName}</h3>
                <ul className="space-y-3">
                  {items.map(({ lecture: l, index: i }) => {
                    const prevId = i > 0 ? lectures[i - 1]?.id : undefined;
                    const dripLocked = !isAdmin && !l.is_preview && !!prevId && !progress?.includes(prevId);
                    const unlocked = (hasAccess || l.is_preview) && !dripLocked;
                    const done = !!progress?.includes(l.id);
                    return (
                      <li
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-soft"
                      >
                        <div className="flex min-w-[200px] flex-1 items-start gap-3">
                          <span className="mt-0.5 text-sm font-semibold text-muted-foreground">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          {l.preview_image_url && <img src={l.preview_image_url} alt={`${l.title} preview`} className="h-16 w-24 rounded-md object-cover" loading="lazy" />}
                          <div>
                            <p className="font-medium text-foreground">{l.title}</p>
                            {l.description && <p className="text-sm text-muted-foreground">{l.description}</p>}
                            <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                              {l.duration && <span>{l.duration}</span>}
                              {l.is_preview && <Badge variant="secondary">Free preview</Badge>}
                              {hasAccess && dripLocked && <span>Complete the previous class to unlock</span>}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {unlocked && l.video_url ? (
                            <Button size="sm" onClick={() => setPlaying(l)}>
                              <PlayCircle className="h-4 w-4" /> Watch
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" disabled>
                              <Lock className="h-4 w-4" /> {unlocked ? "Video coming soon" : "Locked"}
                            </Button>
                          )}
                          {unlocked && user && (
                            <Button
                              size="sm"
                              variant={done ? "secondary" : "outline"}
                              onClick={() => void toggleDone(l.id, done)}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              {done ? "Completed" : "Mark done"}
                            </Button>
                          )}
                          {unlocked && l.resource_url && (
                            <Button asChild size="sm" variant="outline">
                              <a href={l.resource_url} target="_blank" rel="noreferrer">
                                <FileDown className="h-4 w-4" /> Notes / PDF
                              </a>
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
      <WatermarkPlayer
        lecture={playing}
        viewer={user ? { id: user.id, email: user.email ?? null } : null}
        open={!!playing}
        onOpenChange={(o) => !o && setPlaying(null)}
        canTakeNotes={!!user && hasAccess}
      />
    </Layout>
  );
}
