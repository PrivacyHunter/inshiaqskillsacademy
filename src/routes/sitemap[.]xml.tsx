import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SITE_URL } from "@/lib/seo";
import { COURSES_NOTICE_KEY } from "@/lib/courses-notice";
import { STATIC_PATHS, buildSitemap, sitemapCourseSlugs } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const url = process.env['SUPABASE_URL'] ?? import.meta.env['VITE_SUPABASE_URL'];
        const key = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
        const sb = createClient<Database>(url as string, key as string, { auth: { persistSession: false } });
        const [courses, notice] = await Promise.all([
          sb.from("courses").select("slug,published").eq("published", true).order("sort_order").range(0, 4999),
          sb.from("site_settings").select("value").eq("key", COURSES_NOTICE_KEY).maybeSingle(),
        ]);
        if (courses.error || notice.error) return new Response("Sitemap unavailable", { status: 503 });
        const slugs = sitemapCourseSlugs(courses.data ?? [], notice.data?.value, Date.now());
        const xml = buildSitemap(SITE_URL, [...STATIC_PATHS, ...slugs.map((s) => `/courses/${encodeURIComponent(s)}`)]);
        return new Response(xml, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } });
      },
    },
  },
});
