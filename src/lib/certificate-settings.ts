export const ADS_REQUIRED = 20;
export const AD_SECONDS = 60;
export const DELIVERY_DEFAULT = { enabled: false, fee: 2000, message: "Coming soon" };

export function deliverySettings(value?: string | null) {
  try {
    const parsed = JSON.parse(value ?? "{}");
    return {
      enabled: parsed.enabled === true,
      fee: typeof parsed.fee === "number" && Number.isFinite(parsed.fee) && parsed.fee >= 0 && parsed.fee <= 1000000 ? parsed.fee : 2000,
      message: typeof parsed.message === "string" && parsed.message.trim() ? parsed.message.trim().slice(0, 300) : "Coming soon",
    };
  } catch { return { ...DELIVERY_DEFAULT }; }
}

export function adLinks(value?: string | null) {
  const lines = (value ?? "").split("\n");
  return Array.from({ length: ADS_REQUIRED }, (_, i) => lines[i]?.trim() ?? "");
}

export function isDirectAdUrl(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && /\.(mp4|webm|ogg)$/i.test(url.pathname); }
  catch { return false; }
}

export function adTickCredit(elapsedSeconds: number) {
  return elapsedSeconds >= 4.8 && elapsedSeconds <= 12 ? 5 : 0;
}

export function certificateUnlocked(slots: number[]) {
  return new Set(slots.filter((i) => Number.isInteger(i) && i >= 1 && i <= ADS_REQUIRED)).size === ADS_REQUIRED;
}