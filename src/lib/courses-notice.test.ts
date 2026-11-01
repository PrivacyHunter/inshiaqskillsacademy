import { describe, expect, it } from "vitest";
import { parseCoursesNotice, coursesCountdown, coursesNoticeIsActive, launchAtFromPakistanInput, launchAtToPakistanInput } from "./courses-notice";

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
  it("counts the days, hours, minutes and seconds until launch", () => {
    expect(coursesCountdown("2026-11-03T11:04:05Z", Date.parse("2026-11-01T09:01:00Z"))).toEqual({ total: 180185, days: 2, hours: 2, minutes: 3, seconds: 5 });
  });
  it("opens courses exactly at the scheduled deadline without an admin update", () => {
    const notice = { enabled: true, message: "Coming soon", launchAt: "2026-11-01T10:00:00Z" };
    expect(coursesNoticeIsActive(notice, Date.parse("2026-11-01T09:59:59Z"))).toBe(true);
    expect(coursesNoticeIsActive(notice, Date.parse("2026-11-01T10:00:00Z"))).toBe(false);
    expect(coursesNoticeIsActive(notice, Date.parse("2026-11-02T10:00:00Z"))).toBe(false);
  });
  it("keeps manual coming soon when no launch time is set", () => {
    expect(coursesNoticeIsActive({ enabled: true, message: "Soon" }, Date.parse("2026-11-01T10:00:00Z"))).toBe(true);
  });
  it("respects manual off even before the countdown ends", () => {
    expect(coursesNoticeIsActive({ enabled: false, message: "Soon", launchAt: "2026-11-03T10:00:00Z" }, Date.parse("2026-11-01T10:00:00Z"))).toBe(false);
  });
  it("stores admin date and time in Pakistan time regardless of browser timezone", () => {
    expect(launchAtFromPakistanInput("2026-11-01T15:00")).toBe("2026-11-01T10:00:00.000Z");
    expect(launchAtToPakistanInput("2026-11-01T10:00:00.000Z")).toBe("2026-11-01T15:00");
    expect(launchAtFromPakistanInput("")).toBeUndefined();
  });
  it("ignores an invalid stored launch date", () => {
    expect(parseCoursesNotice('{"enabled":true,"message":"Soon","launchAt":"invalid"}')).toEqual({ enabled: true, message: "Soon" });
    expect(coursesCountdown("invalid", 0)).toBeNull();
  });
});