import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const ADS_REQUIRED = 10;
export const AD_SECONDS = 60;

const courseInput = (i: unknown) => z.object({ courseId: z.string().uuid() }).parse(i);

async function hasPassed(ctx: { supabase: any; userId: string }, courseId: string) {
  const { data } = await ctx.supabase.from("quiz_attempts").select("score_percent").eq("user_id", ctx.userId).eq("course_id", courseId).eq("passed", true).order("score_percent", { ascending: false }).limit(1);
  return data?.[0]?.score_percent as number | undefined;
}

export const getFreeCertStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(courseInput)
  .handler(async ({ data, context }) => {
    const score = await hasPassed(context, data.courseId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin.from("ad_views").select("id", { count: "exact", head: true })
      .eq("user_id", context.userId).eq("course_id", data.courseId).not("completed_at", "is", null);
    const { data: s } = await supabaseAdmin.from("site_settings").select("value").eq("key", "ad_videos").maybeSingle();
    const ads = (s?.value ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
    return { passed: score !== undefined, score: score ?? 0, watched: Math.min(count ?? 0, ADS_REQUIRED), ads };
  });

export const startAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(courseInput)
  .handler(async ({ data, context }) => {
    if ((await hasPassed(context, data.courseId)) === undefined) throw new Error("Pass the quiz first.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("ad_views").insert({ user_id: context.userId, course_id: data.courseId }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const completeAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("ad_views").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!row) throw new Error("Ad not found.");
    const elapsed = (Date.now() - new Date(row.started_at).getTime()) / 1000;
    if (elapsed < AD_SECONDS - 2) throw new Error("Please watch the full ad.");
    await supabaseAdmin.from("ad_views").update({ completed_at: new Date().toISOString() }).eq("id", row.id);
    return { ok: true };
  });

/** Returns certificate data only when quiz passed AND 10 full ads watched. */
export const issueFreeCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(courseInput)
  .handler(async ({ data, context }) => {
    const score = await hasPassed(context, data.courseId);
    if (score === undefined) throw new Error("Pass the quiz first.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin.from("ad_views").select("id", { count: "exact", head: true })
      .eq("user_id", context.userId).eq("course_id", data.courseId).not("completed_at", "is", null);
    if ((count ?? 0) < ADS_REQUIRED) throw new Error(`Watch ${ADS_REQUIRED} ads first.`);
    const [{ data: p }, { data: c }] = await Promise.all([
      supabaseAdmin.from("profiles").select("full_name,email").eq("id", context.userId).maybeSingle(),
      supabaseAdmin.from("courses").select("title").eq("id", data.courseId).maybeSingle(),
    ]);
    return {
      name: p?.full_name || p?.email || "Student",
      course: c?.title ?? "Course",
      score,
      certNo: `INSHIAQ-FREE-${context.userId.slice(0, 4).toUpperCase()}${data.courseId.slice(0, 4).toUpperCase()}`,
      date: new Date().toISOString(),
    };
  });
