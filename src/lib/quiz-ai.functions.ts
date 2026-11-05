import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const aiGenerateQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    courseId: z.string().uuid(),
    count: z.number().int().min(3).max(25),
    instructions: z.string().trim().max(500).default(""),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: adminRole } = await context.supabase
      .from("user_roles").select("id").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (!adminRole) throw new Error("Admin access required");
    const { data: course } = await context.supabase
      .from("courses").select("title,description,category,level").eq("id", data.courseId).single();
    if (!course) throw new Error("Course not found");
    const { data: lectures } = await context.supabase
      .from("lectures").select("title,description").eq("course_id", data.courseId).order("sort_order").limit(80);
    const { generateQuizQuestions } = await import("./quiz-ai.server.ts");
    const questions = await generateQuizQuestions({
      count: data.count, instructions: data.instructions,
      course: { ...course, description: course.description?.slice(0, 3000) ?? null },
      lectures: (lectures ?? []).map((l) => ({ title: l.title, description: l.description?.slice(0, 400) ?? null })),
    });
    if (!questions.length) throw new Error("AI returned no usable questions. Try again.");
    return questions;
  });
