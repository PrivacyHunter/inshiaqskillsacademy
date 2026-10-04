import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const schema = z.object({
  courseId: z.string().uuid(),
  couponCode: z.string().trim().toUpperCase().max(40).nullable(),
});

/** Issues (or refreshes) the student's fee challan for a course, pricing it server-side. */
export const generateChallan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => schema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: course, error: cErr } = await supabase
      .from("courses")
      .select("id,price,is_free,published")
      .eq("id", data.courseId)
      .maybeSingle();
    if (cErr || !course || !course.published) throw new Error("Course not found");
    if (course.is_free) throw new Error("This course is free — no challan needed.");

    const { data: existing } = await supabase
      .from("enrollments")
      .select("*")
      .eq("course_id", course.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (existing && existing.status === "approved") return { enrollment: existing, couponError: null };

    const original = Number(course.price);
    let discount = 0;
    let coupon: { id: string; code: string } | null = null;
    let couponError: string | null = null;

    if (data.couponCode) {
      const now = new Date().toISOString();
      const { data: c } = await supabase
        .from("coupons")
        .select("id,code,discount_type,discount_value,max_uses,used_count,coupon_courses(course_id)")
        .eq("code", data.couponCode)
        .eq("is_active", true)
        .lte("starts_at", now)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .maybeSingle();
      const eligible = c && (!c.coupon_courses?.length || c.coupon_courses.some((x) => x.course_id === course.id));
      const hasUses = c && (c.max_uses == null || c.used_count < c.max_uses);
      if (c && eligible && hasUses) {
        const v = Number(c.discount_value);
        discount = Math.min(original, c.discount_type === "percentage" ? Math.round((original * v) / 100) : v);
        coupon = { id: c.id, code: c.code };
      } else {
        couponError = "Coupon is invalid, expired or not available for this course.";
      }
    }

    const fields = {
      original_amount: original,
      discount_amount: discount,
      amount: Math.max(0, original - discount),
      coupon_id: coupon?.id ?? null,
      coupon_code: coupon?.code ?? null,
    };

    if (existing) {
      const { data: row, error } = await supabase
        .from("enrollments")
        .update({ ...fields, status: "pending" })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return { enrollment: row, couponError };
    }
    const { data: row, error } = await supabase
      .from("enrollments")
      .insert({ ...fields, user_id: userId, course_id: course.id, status: "pending" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { enrollment: row, couponError };
  });
