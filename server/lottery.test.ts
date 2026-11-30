import { describe, expect, it } from "vitest";
import {
  calculateEffectiveProbabilities,
  type PrizeItem,
} from "../shared/lottery";
import {
  hashPassword,
  parseAdminToken,
  signAdminToken,
  verifyPassword,
} from "./adminAuth";

const SAMPLE_PRIZES: PrizeItem[] = [
  {
    id: 1,
    name: "頭獎｜勞力士黑水鬼",
    tierLabel: "頭獎",
    description: "",
    category: "physical",
    probability: 5,
    totalStock: 1,
    remainingStock: 1,
    isFallback: false,
    isWinning: true,
    sortOrder: 1,
  },
  {
    id: 2,
    name: "貳獎｜金條二兩",
    tierLabel: "貳獎",
    description: "",
    category: "physical",
    probability: 15,
    totalStock: 5,
    remainingStock: 5,
    isFallback: false,
    isWinning: true,
    sortOrder: 2,
  },
  {
    id: 3,
    name: "參獎｜東京雙人來回機票",
    tierLabel: "參獎",
    description: "",
    category: "physical",
    probability: 30,
    totalStock: 20,
    remainingStock: 20,
    isFallback: false,
    isWinning: true,
    sortOrder: 3,
  },
  {
    id: 4,
    name: "銘謝惠顧",
    tierLabel: "感謝參與",
    description: "",
    category: "none",
    probability: 50,
    totalStock: -1,
    remainingStock: -1,
    isFallback: true,
    isWinning: false,
    sortOrder: 4,
  },
];

describe("calculateEffectiveProbabilities", () => {
  it("validates 100% total and keeps weights unchanged when all stock is available", () => {
    const summary = calculateEffectiveProbabilities(SAMPLE_PRIZES);
    expect(summary.configuredTotal).toBe(100);
    expect(summary.effectiveTotal).toBe(100);
    expect(summary.isConfiguredValid).toBe(true);
    expect(summary.redistributedTotal).toBe(0);
    expect(summary.byPrizeId[1].effectiveProbability).toBe(5);
    expect(summary.byPrizeId[4].effectiveProbability).toBe(50);
  });

  it("zeroes out depleted limited prizes and redistributes their probability to fallback", () => {
    const depleted = SAMPLE_PRIZES.map(p =>
      p.id === 1 || p.id === 2 ? { ...p, remainingStock: 0 } : p
    );
    const summary = calculateEffectiveProbabilities(depleted);
    expect(summary.configuredTotal).toBe(100);
    expect(summary.effectiveTotal).toBe(100);
    expect(summary.redistributedTotal).toBe(20);
    expect(summary.byPrizeId[1].isDepleted).toBe(true);
    expect(summary.byPrizeId[1].effectiveProbability).toBe(0);
    expect(summary.byPrizeId[2].isDepleted).toBe(true);
    expect(summary.byPrizeId[2].effectiveProbability).toBe(0);
    expect(summary.byPrizeId[3].effectiveProbability).toBe(30);
    expect(summary.byPrizeId[4].effectiveProbability).toBe(70);
    expect(summary.byPrizeId[4].absorbedProbability).toBe(20);
  });

  it("flags invalid sum when configured probabilities do not equal 100%", () => {
    const invalid = SAMPLE_PRIZES.map(p =>
      p.id === 4 ? { ...p, probability: 42 } : p
    );
    const summary = calculateEffectiveProbabilities(invalid);
    expect(summary.configuredTotal).toBe(92);
    expect(summary.isConfiguredValid).toBe(false);
  });
});

describe("adminAuth password hashing and JWT verification", () => {
  it("verifies hashed admin password and rejects incorrect ones", () => {
    const hash = hashPassword("admin1234");
    expect(verifyPassword("admin1234", hash)).toBe(true);
    expect(verifyPassword("wrongpass", hash)).toBe(false);
  });

  it("signs and verifies valid admin JWT tokens", async () => {
    const secret = "test-random-secret-value-at-least-32-characters-long";
    const tokenV1 = await signAdminToken(
      { adminId: 1, username: "admin", sessionVersion: 1 },
      secret
    );
    const parsed = await parseAdminToken(tokenV1, secret);
    expect(parsed).toEqual({ adminId: 1, username: "admin", sessionVersion: 1 });
    expect(await parseAdminToken("invalid.token.here", secret)).toBeNull();
  });
});
