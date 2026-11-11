import { describe, it, expect } from "vitest";
import { sitemapCourseSlugs } from "./sitemap";
const courses = [{ slug: "live-one", published: true }, { slug: "draft", published: false }];
describe("sitemap courses", () => {
  it("lists only published courses when catalog is live", () => {
    expect(sitemapCourseSlugs(courses, JSON.stringify({ enabled: false, message: "x" }), 0)).toEqual(["live-one"]);
  });
  it("lists no courses while coming soon", () => {
    expect(sitemapCourseSlugs(courses, JSON.stringify({ enabled: true, message: "x" }), 0)).toEqual([]);
  });
});
