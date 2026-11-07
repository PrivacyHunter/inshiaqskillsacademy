import { describe, it, expect } from "vitest";
import { ADS_REQUIRED, AD_SECONDS, deliverySettings, certificateUnlocked, adTickCredit, adLinks } from "./certificate-settings";

describe("certificate rules", () => {
  it("requires all twenty distinct ads", () => {
    expect(ADS_REQUIRED).toBe(20);
    expect(certificateUnlocked(Array.from({ length: 19 }, (_, i) => i + 1))).toBe(false);
    expect(certificateUnlocked(Array.from({ length: 20 }, (_, i) => i + 1))).toBe(true);
    expect(certificateUnlocked(Array(20).fill(1))).toBe(false);
  });
  it("each ad needs sixty seconds", () => { expect(AD_SECONDS).toBe(60); });
  it("defaults delivery to locked and PKR 2000", () => {
    expect(deliverySettings(null)).toEqual({ enabled: false, fee: 2000, message: "Coming soon" });
  });
  it("allows admin fee, unlock and notice changes", () => {
    expect(deliverySettings('{"enabled":true,"fee":2500,"message":"Available"}')).toEqual({ enabled: true, fee: 2500, message: "Available" });
  });
  it("rapid calls and idle gaps cannot advance the ad timer", () => {
    expect(adTickCredit(0.1)).toBe(0); expect(adTickCredit(60)).toBe(0); expect(adTickCredit(5)).toBe(5);
  });
  it("preserves twenty numbered slots including empty links", () => {
    expect(adLinks("https://example.org/1.mp4\n\nhttps://example.org/3.mp4")[2]).toBe("https://example.org/3.mp4");
    expect(adLinks("")).toHaveLength(20);
  });
});