import { describe, expect, it } from "vitest";
import { parseCoursesNotice } from "./courses-notice";

describe("courses availability", () => {
  it("shows Coming soon before an admin saves a setting", () => {
    expect(parseCoursesNotice(null)).toEqual({ enabled: true, message: "Coming soon" });
  });
  it("allows an admin to turn the notice off", () => {
    expect(parseCoursesNotice('{"enabled":false,"message":"Coming soon"}').enabled).toBe(false);
  });
  it("retains an admin's replacement message", () => {
    expect(parseCoursesNotice('{"enabled":true,"message":"New courses next week"}').message).toBe("New courses next week");
  });
});