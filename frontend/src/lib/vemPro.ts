import type { ProviderName } from "./api";

export const providerLabels: Record<ProviderName, string> = {
  openai: "ChatGPT",
  anthropic: "Claude",
  gemini: "Gemini",
};

export const providerTone: Record<ProviderName, string> = {
  openai: "provider-openai",
  anthropic: "provider-anthropic",
  gemini: "provider-gemini",
};

export function toneClass(tone: "positive" | "neutral" | "warning" | "critical") {
  if (tone === "positive") return "tone-positive";
  if (tone === "warning") return "tone-warning";
  if (tone === "critical") return "tone-critical";
  return "tone-neutral";
}

export function metricToneClass(value: number, goodThreshold = 70, warnThreshold = 45) {
  if (value >= goodThreshold) return "tone-positive";
  if (value >= warnThreshold) return "tone-warning";
  return "tone-critical";
}

export function sentimentTone(value: number) {
  if (value > 0.15) return "tone-positive";
  if (value < -0.15) return "tone-critical";
  return "tone-neutral";
}

export function formatPercent(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

export function humanizeAuthorityBucket(value: string) {
  if (value === "high") return "High";
  if (value === "medium") return "Medium";
  return "Low";
}

export function humanizeSourceType(value: string) {
  const labels: Record<string, string> = {
    first_party: "Official site",
    editorial: "Editorial",
    directory: "Directory",
    review: "Review site",
    reference: "Reference",
    other: "Other",
  };
  return labels[value] ?? value;
}

export function simpleVisibilityMessage(score: number, providerGap: number) {
  if (score >= 75 && providerGap <= 25) {
    return "The brand is showing up consistently and clearly.";
  }
  if (score >= 50) {
    return "The brand is visible, but the result is not consistent yet.";
  }
  return "The brand is easy to miss right now and needs stronger visibility.";
}
