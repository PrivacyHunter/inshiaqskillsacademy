import { describe, expect, it } from "vitest";
import { coinsToPkr, referralCoins, convertedCoins, withdrawalSchema } from "./rewards";

describe("Reward business rules", () => {
  it("10,000 coins equal PKR 10", () => expect(coinsToPkr(10000)).toBe(10));
  it("first paid referral purchase earns ten percent in coins", () => expect(referralCoins(2000)).toBe(200000));
  it("converts the coin value using the selected currency rate", () => expect(convertedCoins(10000, 0.004)).toBe(0.04));
  it("rejects negative withdrawals", () => expect(withdrawalSchema.safeParse({ coins: -10, currency: "PKR", details: "Bank account details" }).success).toBe(false));
});