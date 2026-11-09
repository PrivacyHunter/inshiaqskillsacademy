export const SITE_URL = "https://inshiaqskillsacademy.tech";
export const OG_IMAGE = `${SITE_URL}/brand/inshiaq-logo.png`;

type SeoInput = {
  title: string;
  description: string;
  path: string;
  type?: string;
  noindex?: boolean;
};

/** Builds per-route title, description, canonical, Open Graph and Twitter tags. */
export function seo({ title, description, path, type = "website", noindex }: SeoInput) {
  const fullTitle = `${title} | Inshiaq Skills Academy`;
  const url = `${SITE_URL}${path}`;
  const meta: Array<Record<string, string>> = [
    { title: fullTitle },
    { name: "description", content: description },
    { property: "og:title", content: fullTitle },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:type", content: type },
    { property: "og:image", content: OG_IMAGE },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: fullTitle },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: OG_IMAGE },
  ];
  if (noindex) meta.push({ name: "robots", content: "noindex, nofollow" });
  return { meta, links: [{ rel: "canonical", href: url }] };
}
