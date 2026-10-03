import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const inputSchema = z.object({
  goals: z.string().trim().min(8).max(500),
  topics: z.string().trim().min(2).max(240),
  experience: z.enum(["beginner", "some", "experienced"]),
});

export const recommendStudyPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: courses, error } = await context.supabase
      .from("courses")
      .select("id,title,slug,category,level,duration,short_description,is_free,price,thumbnail_url")
      .eq("published", true)
      .order("sort_order")
      .limit(100);
    if (error) throw new Error("Courses could not be loaded.");
    if (!courses?.length) return { introduction: "Courses are coming soon.", nextStep: "Check the catalog again later.", recommendations: [] };

    const { createStudyPath } = await import("./study-path.server.ts");
    const path = await createStudyPath({
      ...data,
      courses: courses.map(({ id, title, category, level, duration, short_description, is_free }) => ({
        id, title, category, level, duration, short_description, is_free,
      })),
    });
    const byId = new Map(courses.map((course) => [course.id, course]));
    const seen = new Set<string>();
    return {
      introduction: path.introduction.slice(0, 500),
      nextStep: path.nextStep.slice(0, 300),
      recommendations: path.recommendations.flatMap((item) => {
        const course = byId.get(item.courseId);
        if (!course || seen.has(item.courseId) || seen.size >= 3) return [];
        seen.add(item.courseId);
        return [{ course, reason: item.reason.slice(0, 400), studyStep: item.studyStep.slice(0, 400) }];
      }),
    };
  });