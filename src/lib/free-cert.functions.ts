import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADS_REQUIRED, AD_SECONDS, adLinks, isDirectAdUrl, adTickCredit, certificateUnlocked } from "@/lib/certificate-settings";
export { ADS_REQUIRED, AD_SECONDS } from "@/lib/certificate-settings";

const courseInput = (i: unknown) => z.object({ courseId: z.string().uuid() }).parse(i);
type Context = { supabase: SupabaseClient<Database>; userId: string };
async function hasPassed(ctx: Context, courseId: string) {
  const { data, error } = await ctx.supabase.from("quiz_attempts").select("score_percent").eq("user_id", ctx.userId).eq("course_id", courseId).eq("passed", true).order("score_percent", { ascending: false }).limit(1);
  if (error) throw new Error("Could not check quiz result.");
  return data?.[0]?.score_percent;
}

export const getFreeCertStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(courseInput)
  .handler(async ({ data, context }) => {
    const score = await hasPassed(context, data.courseId);
    // User-scoped RLS reads for ordinary student data.
    const [{ data: views, error }, { data: setting }] = await Promise.all([
      context.supabase.from("ad_views").select("ad_index").eq("user_id", context.userId).eq("course_id", data.courseId).not("completed_at", "is", null),
      context.supabase.from("site_settings").select("value").eq("key", "ad_videos").maybeSingle(),
    ]);
    if (error) throw new Error("Could not load ad progress.");
    const completed = [...new Set((views ?? []).flatMap((v) => v.ad_index === null ? [] : [v.ad_index]))];
    return { passed: score !== undefined, score: score ?? 0, watched: completed.length, completed, ads: adLinks(setting?.value) };
  });

export const startAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ courseId: z.string().uuid(), adIndex: z.number().int().min(1).max(20) }).parse(i))
  .handler(async ({ data, context }) => {
    if ((await hasPassed(context, data.courseId)) === undefined) throw new Error("Pass the quiz first.");
    const [{ data: setting }, { data: views, error: viewError }] = await Promise.all([
      context.supabase.from("site_settings").select("value").eq("key", "ad_videos").maybeSingle(),
      context.supabase.from("ad_views").select("ad_index").eq("user_id", context.userId).eq("course_id", data.courseId).not("completed_at", "is", null),
    ]);
    if (viewError) throw new Error("Could not check ad progress.");
    const completed = new Set((views ?? []).map((v) => v.ad_index));
    if (completed.has(data.adIndex)) throw new Error("This ad is already completed.");
    for (let i = 1; i < data.adIndex; i++) if (!completed.has(i)) throw new Error("Complete earlier ads first.");
    const src = adLinks(setting?.value)[data.adIndex - 1] ?? "";
    if (!isDirectAdUrl(src)) throw new Error("This ad needs a direct HTTPS MP4, WebM or OGG video link from admin.");
    // Privileged writes only: students cannot modify watch credit through the Data API.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("ad_views").insert({ user_id: context.userId, course_id: data.courseId, ad_index: data.adIndex }).select("id").single();
    if (error) throw new Error("Could not start ad.");
    return { id: row.id, src };
  });

export const tickAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("ad_views").select("id,last_tick_at,watched_seconds,completed_at,ad_index").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (error || !row || row.ad_index === null) throw new Error("Ad not found.");
    if (row.completed_at) return { watched: AD_SECONDS };
    const now = new Date();
    const credit = adTickCredit((now.getTime() - new Date(row.last_tick_at).getTime()) / 1000);
    const watched = Math.min(AD_SECONDS, row.watched_seconds + credit);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error: updateError } = await supabaseAdmin.from("ad_views").update({ watched_seconds: watched, last_tick_at: now.toISOString() }).eq("id", row.id).eq("last_tick_at", row.last_tick_at).select("watched_seconds").maybeSingle();
    if (updateError) throw new Error("Could not save watch time.");
    return { watched: updated?.watched_seconds ?? row.watched_seconds };
  });

export const completeAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("ad_views").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!row || row.ad_index === null) throw new Error("Ad not found.");
    if (row.completed_at) return { ok: true };
    if (row.watched_seconds < AD_SECONDS) throw new Error("Please watch the full 60 seconds before submitting.");
    if ((await hasPassed(context, row.course_id)) === undefined) throw new Error("Pass the quiz first.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("ad_views").update({ completed_at: new Date().toISOString() }).eq("id", row.id).is("completed_at", null);
    if (error) throw new Error("Could not submit this ad. Refresh your progress.");
    return { ok: true };
  });

export const issueFreeCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(courseInput)
  .handler(async ({ data, context }) => {
    const score = await hasPassed(context, data.courseId);
    if (score === undefined) throw new Error("Pass the quiz first.");
    const { data: views, error } = await context.supabase.from("ad_views").select("ad_index").eq("user_id", context.userId).eq("course_id", data.courseId).not("completed_at", "is", null);
    if (error || !certificateUnlocked((views ?? []).flatMap((v) => v.ad_index === null ? [] : [v.ad_index]))) throw new Error(`Watch and submit all ${ADS_REQUIRED} ads first.`);
    const [{ data: p }, { data: c }] = await Promise.all([
      context.supabase.from("profiles").select("full_name,email").eq("id", context.userId).maybeSingle(),
      context.supabase.from("courses").select("title").eq("id", data.courseId).maybeSingle(),
    ]);
    return { name: p?.full_name || p?.email || "Student", course: c?.title ?? "Course", score,
      certNo: `INSHIAQ-FREE-${context.userId.replaceAll("-", "").toUpperCase()}-${data.courseId.replaceAll("-", "").toUpperCase()}`, date: new Date().toISOString() };
  });
