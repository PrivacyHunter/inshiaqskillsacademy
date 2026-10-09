export function courseBilling(course: { is_free: boolean; price: number }) {
  return { requiresPayment: !course.is_free, fee: course.is_free ? 0 : Number(course.price) };
}