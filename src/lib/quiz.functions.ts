import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const PASS_PERCENT = 70;

type Ctx = { supabase: any; userId: string };

/** Student must have access and have completed every lecture before taking the quiz. */
async function assertEligible(ctx: Ctx, courseId: string) {
  const { data: access } = await ctx.supabase.rpc("has_course_access", { _user_id: ctx.userId, _course_id: courseId });
  if (!access) throw new Error("You don't have access to this course.");
  const { count: total } = await ctx.supabase.from("lectures").select("id", { count: "exact", head: true }).eq("course_id", courseId);
  const { count: done } = await ctx.supabase
    .from("lecture_progress").select("id", { count: "exact", head: true })
    .eq("course_id", courseId).eq("user_id", ctx.userId);
  if (!total || (done ?? 0) < total) throw new Error("Complete all lectures to unlock the quiz.");
}

export const getQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ courseId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertEligible(context, data.courseId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: qs, error } = await supabaseAdmin
      .from("quiz_questions").select("id,question,options").eq("course_id", data.courseId).order("sort_order");
    if (error) throw new Error(error.message);
    return (qs ?? []).map((q) => ({ id: q.id, question: q.question, options: (q.options as string[]) ?? [] }));
  });

export const submitQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ courseId: z.string().uuid(), answers: z.record(z.string().uuid(), z.number().int().min(0).max(10)) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertEligible(context, data.courseId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: qs } = await supabaseAdmin.from("quiz_questions").select("id,correct_index").eq("course_id", data.courseId);
    const total = qs?.length ?? 0;
    if (!total) throw new Error("This course has no quiz yet.");
    const correct = (qs ?? []).filter((q) => data.answers[q.id] === q.correct_index).length;
    const score = Math.round((correct / total) * 100);
    const passed = score >= PASS_PERCENT;
    const { error } = await supabaseAdmin.from("quiz_attempts").insert({
      user_id: context.userId, course_id: data.courseId, score_percent: score,
      correct_count: correct, total_count: total, passed,
    });
    if (error) throw new Error(error.message);
    return { score, correct, total, passed };
  });
