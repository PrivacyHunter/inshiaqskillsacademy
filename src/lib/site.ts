export const SITE = {
  name: "INSHIAQ SKILLS ACADEMY",
  tagline: "Empowering Minds | Building Futures",
  since: "2023",
  whatsapp: "https://whatsapp.com/channel/0029VaDVwyD7T8bQTsUGwN1f",
};

export function formatPrice(price: number | null | undefined, isFree?: boolean) {
  if (isFree || !price) return "Free";
  return `PKR ${Number(price).toLocaleString("en-PK")}`;
}

export function statusLabel(status: string) {
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  return "Pending review";
}

// Brand images served from /public so they work on every host (Lovable, Vercel, custom).
export const BRAND = {
  logo: { url: "/brand/inshiaq-logo.png" },
  emblem: { url: "/brand/inshiaq-emblem.png" },
};

/** Certificate fee (PKR) incl. home delivery — Default only; current delivery settings are enforced by the DB trigger. */
export const CERTIFICATE_FEE = 2000;
