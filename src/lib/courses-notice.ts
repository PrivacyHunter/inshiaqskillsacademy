export const COURSES_NOTICE_KEY = "courses_notice";
export type CoursesNotice = { enabled: boolean; message: string };
export const DEFAULT_COURSES_NOTICE: CoursesNotice = { enabled: true, message: "Coming soon" };

export function parseCoursesNotice(value: string | null | undefined): CoursesNotice {
  if (!value) return DEFAULT_COURSES_NOTICE;
  try {
    const notice = JSON.parse(value);
    if (typeof notice.enabled !== "boolean" || typeof notice.message !== "string") return DEFAULT_COURSES_NOTICE;
    return { enabled: notice.enabled, message: notice.message.trim() || DEFAULT_COURSES_NOTICE.message };
  } catch {
    return DEFAULT_COURSES_NOTICE;
  }
}