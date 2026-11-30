export type PrizeCategory = "physical" | "cash" | "none";
export type ParticipationMode =
  | "unlimited"
  | "device_once"
  | "member_once"
  | "serial_code";
export type ClaimStatus = "pending" | "claimed" | "void";
export type SerialCodeStatus = "unused" | "used" | "disabled";

export interface PrizeItem {
  id: number;
  name: string;
  tierLabel: string;
  description: string;
  category: PrizeCategory;
  probability: number;
  totalStock: number;
  remainingStock: number;
  isFallback: boolean;
  isWinning: boolean;
  sortOrder: number;
}

export interface EffectivePrizeInfo {
  prizeId: number;
  configuredProbability: number;
  effectiveProbability: number;
  isDepleted: boolean;
  absorbedProbability: number;
  isDesignatedFallback: boolean;
}

export interface ProbabilitySummary {
  configuredTotal: number;
  effectiveTotal: number;
  isConfiguredValid: boolean;
  fallbackPrizeId: number | null;
  redistributedTotal: number;
  byPrizeId: Record<number, EffectivePrizeInfo>;
}

export const PARTICIPATION_MODE_META: Record<
  ParticipationMode,
  { label: string; shortLabel: string; description: string }
> = {
  serial_code: {
    label: "會員帳號＋刮卡序號驗證（預設・每組序號限用 1 次）",
    shortLabel: "會員帳號＋刮卡序號",
    description:
      "玩家須輸入「會員帳號」與代理派發之「刮卡序號」即可開刮，每組序號核銷後即自動失效。",
  },
  unlimited: {
    label: "不限次數（即時體驗 / 測試模式）",
    shortLabel: "不限次數",
    description:
      "開放無限次刮獎，會員帳號與刮卡序號皆為選填（若填寫序號亦會即時核銷），適合純體驗測試。",
  },
  device_once: {
    label: "每台裝置限刮 1 次（LocalStorage + 後端驗證）",
    shortLabel: "每台裝置限 1 次",
    description:
      "透過瀏覽器 LocalStorage 與後端裝置識別雙重鎖定，同一裝置僅能參加抽獎一次。",
  },
  member_once: {
    label: "會員帳號／手機姓名驗證（每人限玩 1 次）",
    shortLabel: "每人限玩 1 次",
    description:
      "參加者必須填寫「會員帳號 / 手機號碼或姓名」，由資料庫驗證每人限抽獎一次。",
  },
};

export function roundProbability(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure deterministic effective probability engine.
 * - Any limited prize (totalStock !== -1) whose remainingStock <= 0 is automatically
 *   zeroed out so grand prizes can NEVER be oversold.
 * - All zeroed-out probability is automatically transferred to the active fallback prize
 *   (marked isFallback, or falling back to a 'none' unlimited prize / last unlimited prize).
 */
export function calculateEffectiveProbabilities(
  items: PrizeItem[]
): ProbabilitySummary {
  const configuredTotal = roundProbability(
    items.reduce((acc, item) => acc + Math.max(0, Number(item.probability) || 0), 0)
  );
  const isConfiguredValid = Math.abs(configuredTotal - 100) < 0.01;

  const isAvailable = (p: PrizeItem) => p.totalStock === -1 || p.remainingStock > 0;

  // Determine the active fallback target that receives depleted prize probabilities
  const fallbackPrize =
    items.find(p => p.isFallback && isAvailable(p)) ??
    items.find(p => p.category === "none" && p.totalStock === -1) ??
    items.find(p => p.category === "none" && isAvailable(p)) ??
    [...items].reverse().find(p => p.totalStock === -1) ??
    items.find(p => isAvailable(p)) ??
    null;

  let redistributedTotal = 0;
  const byPrizeId: Record<number, EffectivePrizeInfo> = {};

  for (const item of items) {
    const configured = Math.max(0, Number(item.probability) || 0);
    const depleted = !isAvailable(item);
    if (depleted) {
      redistributedTotal += configured;
    }
    byPrizeId[item.id] = {
      prizeId: item.id,
      configuredProbability: roundProbability(configured),
      effectiveProbability: depleted ? 0 : roundProbability(configured),
      isDepleted: depleted,
      absorbedProbability: 0,
      isDesignatedFallback: fallbackPrize?.id === item.id,
    };
  }

  redistributedTotal = roundProbability(redistributedTotal);

  if (fallbackPrize && redistributedTotal > 0) {
    const entry = byPrizeId[fallbackPrize.id];
    if (entry) {
      entry.absorbedProbability = redistributedTotal;
      entry.effectiveProbability = roundProbability(
        entry.effectiveProbability + redistributedTotal
      );
    }
  }

  const effectiveTotal = roundProbability(
    Object.values(byPrizeId).reduce((acc, info) => acc + info.effectiveProbability, 0)
  );

  return {
    configuredTotal,
    effectiveTotal,
    isConfiguredValid,
    fallbackPrizeId: fallbackPrize?.id ?? null,
    redistributedTotal,
    byPrizeId,
  };
}
