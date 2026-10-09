import { describe, expect, it } from "vitest";
import { courseBilling } from "./course-billing";

describe("course billing", () => {
  it("keeps free-course vouchers at zero without checkout", () => {
    expect(courseBilling({ is_free: true, price: 10 })).toEqual({ requiresPayment: false, fee: 0 });
  });
  it("restores payment when the same free course becomes paid at 10 rupees", () => {
    const course = { is_free: true, price: 0 };
    course.is_free = false;
    course.price = 10;
    expect(courseBilling(course)).toEqual({ requiresPayment: true, fee: 10 });
  });
});