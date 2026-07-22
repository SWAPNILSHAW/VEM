import type { BrandProfile } from "./api";

const STORAGE_KEY = "vem-recent-brand-ids";
const MAX_RECENT_BRANDS = 8;

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadRecentBrandIds(): string[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

export function recordRecentBrandId(brandId: string) {
  if (!canUseStorage() || !brandId) return;
  const next = [brandId, ...loadRecentBrandIds().filter((value) => value !== brandId)].slice(0, MAX_RECENT_BRANDS);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function sortBrandsByRecent(brands: BrandProfile[]) {
  const recentIds = loadRecentBrandIds();
  const recentRank = new Map(recentIds.map((id, index) => [id, index]));
  return [...brands].sort((left, right) => {
    const leftRank = recentRank.get(left.id);
    const rightRank = recentRank.get(right.id);
    if (leftRank != null && rightRank != null) return leftRank - rightRank;
    if (leftRank != null) return -1;
    if (rightRank != null) return 1;
    return left.name.localeCompare(right.name);
  });
}
