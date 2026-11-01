export const COURSES_NOTICE_KEY = "courses_notice";
export type CoursesNotice = { enabled: boolean; message: string; launchAt?: string };
export const DEFAULT_COURSES_NOTICE: CoursesNotice = { enabled: true, message: "Coming soon" };

export function parseCoursesNotice(value: string | null | undefined): CoursesNotice {
  if (!value) return DEFAULT_COURSES_NOTICE;
  try {
    const notice = JSON.parse(value);
    if (typeof notice.enabled !== "boolean" || typeof notice.message !== "string") return DEFAULT_COURSES_NOTICE;
    const launchAt = typeof notice.launchAt === "string" && Number.isFinite(Date.parse(notice.launchAt)) ? notice.launchAt : undefined;
    return { enabled: notice.enabled, message: notice.message.trim() || DEFAULT_COURSES_NOTICE.message, ...(launchAt ? { launchAt } : {}) };
  } catch {
    return DEFAULT_COURSES_NOTICE;
  }
}

export function coursesCountdown(launchAt: string | undefined, now: number) {
  if (!launchAt || !Number.isFinite(Date.parse(launchAt))) return null;
  const total = Math.max(0, Math.ceil((Date.parse(launchAt) - now) / 1000));
  return {
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

export function coursesNoticeIsActive(notice: CoursesNotice, now: number) {
  if (!notice.enabled) return false;
  const countdown = coursesCountdown(notice.launchAt, now);
  return countdown === null || countdown.total > 0;
}

// Admin inputs always use Pakistan time, independently of the device timezone.
export function launchAtFromPakistanInput(value: string): string | undefined {
  if (!value) return undefined;
  const timestamp = Date.parse(`${value}+05:00`);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
}

export function launchAtToPakistanInput(value: string | undefined): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  return new Date(Date.parse(value) + 5 * 3600 * 1000).toISOString().slice(0, 16);
}