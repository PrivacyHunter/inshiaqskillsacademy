export function courseBilling(course: { is_free: boolean; price: number }) {
  return { requiresPayment: !course.is_free, fee: course.is_free ? 0 : Number(course.price) };
}

export function hasPaidApproval(enrollment: { status: string; original_amount: number | null; amount: number | null; payment_method_name: string | null } | null | undefined) {
  return enrollment?.status === "approved" && enrollment.payment_method_name !== "Free" && Number(enrollment.original_amount ?? enrollment.amount ?? 0) > 0;
}