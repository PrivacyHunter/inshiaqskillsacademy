import { coursesNoticeIsActive, parseCoursesNotice } from "@/lib/courses-notice";

export const STATIC_PATHS = ["/", "/courses", "/free", "/live", "/about", "/contact", "/auth"];

/** Course slugs to list: none while the catalog is "coming soon"; only published courses otherwise. */
export function sitemapCourseSlugs(courses: { slug: string; published: boolean }[], noticeValue: string | null | undefined, now: number) {
  if (coursesNoticeIsActive(parseCoursesNotice(noticeValue), now)) return [];
  return courses.filter((c) => c.published && c.slug).map((c) => c.slug);
}

export function buildSitemap(base: string, paths: string[]) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${esc(base + p)}</loc></url>`).join("\n")}\n</urlset>\n`;
}
