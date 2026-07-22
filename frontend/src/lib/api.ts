import { getDemoResponse } from "./demoData";
import { isDemoMode } from "./runtime";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export type ProviderName = "openai" | "anthropic" | "gemini";

export interface BrandProfile {
  id: string;
  name: string;
  aliases: string[];
  products: string[];
  competitors: string[];
  ticker?: string | null;
  domain?: string | null;
  description?: string | null;
}

export interface PromptSet {
  id: string;
  name: string;
  description: string;
  prompts: string[];
}

export interface EvidenceItem {
  run_id: string;
  provider: ProviderName;
  brand_id: string;
  mention: string;
  sentiment_label: string;
  sentiment_score: number;
  sentence_text: string;
  similar_text?: string | null;
}

export interface ProviderResult {
  provider: ProviderName;
  model: string;
  prompt_hash: string;
  prompt_text: string;
  response_text: string;
  original_response_text: string;
  normalized_response_text: string;
  latency_ms: number;
  status: string;
  cached: boolean;
  request_id?: string | null;
  archive_uri?: string | null;
  error_message?: string | null;
}

export interface Mention {
  brand_id: string;
  alias: string;
  sentence_text: string;
  confidence: number;
  detection_source: string;
  provider: ProviderName;
}

export interface MentionSentiment {
  brand_id: string;
  label: string;
  score: number;
  confidence: number;
  window_text: string;
  provider: ProviderName;
}

export interface ProviderPayload {
  result: ProviderResult;
  mentions: Mention[];
  sentiments: MentionSentiment[];
  evidence: EvidenceItem[];
}

export interface Recommendation {
  brand_id: string;
  priority: string;
  title: string;
  rationale: string;
  suggested_actions: string[];
}

export interface AnalyticsExplanation {
  mention_reason: string;
  sentiment_reason: string;
  rank_reason: string;
  visibility_reason: string;
}

export interface QueryRunResponse {
  run_id: string;
  prompt: string;
  prompt_hash: string;
  status: string;
  created_at: string;
  prompt_set_id?: string | null;
  providers: ProviderPayload[];
  recommendations: Recommendation[];
}

export interface AnalyzeProviderSummary {
  provider: ProviderName;
  mentioned: boolean;
  mention_count: number;
  sentiment: "positive" | "neutral" | "negative";
  rank: "top" | "middle" | "low" | "not_mentioned";
  visibility_score: number;
  context_relevance: number;
  matched_terms: string[];
  site_present: boolean;
  site_reference_count: number;
  site_explanation: string;
  response_text: string;
  analytics_explanations: AnalyticsExplanation;
}

export interface AnalyzeResponse {
  brand: string;
  brand_id: string;
  product?: string | null;
  domain?: string | null;
  query: string;
  run_id: string;
  mentioned: boolean;
  mention_count: number;
  sentiment: "positive" | "neutral" | "negative";
  rank: "top" | "middle" | "low" | "not_mentioned";
  visibility_score: number;
  context_relevance: number;
  tracked_terms: string[];
  matched_terms: string[];
  geo_priority: "high" | "medium" | "low";
  site_present: boolean;
  site_reference_count: number;
  site_visibility_explanation: string;
  why_not_visible: string[];
  suggestions: string[];
  provider_breakdown: AnalyzeProviderSummary[];
  run: QueryRunResponse;
}

export interface BrandMetrics {
  brand: BrandProfile;
  date_range_days: number;
  total_runs: number;
  coverage: number;
  share_of_voice: number;
  cross_model_coverage: number;
  average_sentiment: number;
  sentiment_breakdown: Record<string, number>;
  top_topics: Array<{ label: string; relevance: number; evidence_count: number }>;
  recommendations: Recommendation[];
  recent_evidence: EvidenceItem[];
  run_history: Array<{
    run_id: string;
    created_at: string;
    prompt: string;
    status: string;
    providers_total: number;
    providers_mentioning: number;
    visibility_score: number;
    mention_count: number;
    average_sentiment: number;
    site_present: boolean;
    score_delta: number;
  }>;
  model_disagreement_index: number;
  context_clusters: Array<{
    label: string;
    evidence_count: number;
    average_sentiment: number;
    providers: ProviderName[];
    evidence_sentences: string[];
  }>;
  missed_opportunities: Array<{
    run_id: string;
    prompt: string;
    visibility_score: number;
    providers_mentioning: ProviderName[];
    reason: string;
    recommended_action: string;
  }>;
}

export interface DashboardKpi {
  label: string;
  value: number | string;
  subtitle: string;
  delta: number;
  tone: "positive" | "neutral" | "warning" | "critical";
}

export interface ProviderComparisonCard {
  provider: ProviderName;
  display_name: string;
  mention_rate: number;
  average_visibility_score: number;
  citation_count: number;
  average_latency_ms: number;
  trust_gap: number;
  status: string;
}

export interface TrendPoint {
  timestamp: string;
  label: string;
  visibility_score: number;
  mention_count: number;
  average_sentiment: number;
  site_present: boolean;
}

export interface GeoMetricPoint {
  location_id: string;
  city: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  visibility_score: number;
  geo_share_of_answer: number;
  citation_score: number;
  sentiment_score: number;
  provider_gap: number;
  trend: "up" | "flat" | "down";
}

export interface DashboardSummary {
  brand: BrandProfile;
  period_days: number;
  ai_visibility_score: number;
  geo_share_of_answer: number;
  provider_trust_gap: number;
  citation_authority_mix: Record<string, number>;
  kpis: DashboardKpi[];
  provider_cards: ProviderComparisonCard[];
  geo_metrics: GeoMetricPoint[];
  trend: TrendPoint[];
  top_opportunities: string[];
  recommendations: Recommendation[];
  evidence: EvidenceItem[];
}

export interface CitationDomainMetric {
  domain: string;
  count: number;
  authority_bucket: "high" | "medium" | "low";
  source_type: "first_party" | "editorial" | "directory" | "review" | "reference" | "other";
}

export interface CitationAnalytics {
  brand: BrandProfile;
  period_days: number;
  authority_mix: Record<string, number>;
  source_mix: Record<string, number>;
  top_domains: CitationDomainMetric[];
  top_recommendations: Recommendation[];
}

export interface CompetitorAnalysisItem {
  brand_id: string;
  brand_name: string;
  coverage: number;
  share_of_answer: number;
  visibility_score: number;
  average_sentiment: number;
  cross_model_coverage: number;
  model_disagreement_index: number;
  rank: number;
  gap_vs_primary: number;
}

export interface CompetitorAnalysis {
  primary_brand: BrandProfile;
  period_days: number;
  items: CompetitorAnalysisItem[];
}

export interface EvidenceSearchResponse {
  brand_id: string;
  query: string;
  page: number;
  page_size: number;
  total: number;
  evidence: EvidenceItem[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (isDemoMode) {
    return getDemoResponse<T>(path, init);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
    },
    ...init,
  });

  if (!response.ok) {
    let detail = "";
    const contentType = response.headers.get("content-type") ?? "";
    try {
      if (contentType.includes("application/json")) {
        const payload = await response.json();
        detail =
          payload?.detail ??
          payload?.message ??
          (Array.isArray(payload) ? payload.map((item) => item?.msg).filter(Boolean).join("; ") : "");
      } else {
        detail = (await response.text()).trim();
      }
    } catch {
      detail = "";
    }

    throw new Error(detail ? `Request failed (${response.status}): ${detail}` : `Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function fetchBrands() {
  return request<BrandProfile[]>("/v1/brands");
}

export async function fetchPromptSets() {
  return request<PromptSet[]>("/v1/prompt-sets");
}

export async function createRun(payload: { prompt: string; providers: ProviderName[]; use_cache: boolean }) {
  return request<QueryRunResponse>("/v1/runs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function analyzeBrand(payload: {
  query: string;
  brand: string;
  product?: string;
  domain?: string;
  providers: ProviderName[];
  use_cache: boolean;
}) {
  return request<AnalyzeResponse>("/analyze", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchBrandMetrics(brandId: string, days = 30) {
  return request<BrandMetrics>(`/v1/brands/${brandId}/metrics?days=${days}`);
}

export async function fetchBrandEvidence(brandId: string) {
  return request<{ brand_id: string; evidence: EvidenceItem[] }>(`/v1/brands/${brandId}/evidence`);
}

export async function executePromptSet(promptSetId: string, limit = 3) {
  return request<{ prompt_set: PromptSet; run_ids: string[] }>(`/v1/prompt-sets/${promptSetId}/execute?limit=${limit}`, {
    method: "POST",
  });
}

export async function fetchDashboardSummary(brandId: string, days = 30) {
  return request<DashboardSummary>(`/v1/dashboard/summary?brand_id=${brandId}&days=${days}`);
}

export async function fetchProviderComparison(brandId: string, days = 30) {
  return request<ProviderComparisonCard[]>(`/v1/providers/comparison?brand_id=${brandId}&days=${days}`);
}

export async function fetchGeoMetrics(brandId: string, days = 30) {
  return request<GeoMetricPoint[]>(`/v1/geo/metrics?brand_id=${brandId}&days=${days}`);
}

export async function fetchCitationAnalytics(brandId: string, days = 30) {
  return request<CitationAnalytics>(`/v1/citations/analytics?brand_id=${brandId}&days=${days}`);
}

export async function fetchCompetitorAnalysis(brandId: string, days = 30) {
  return request<CompetitorAnalysis>(`/v1/competitors/analysis?brand_id=${brandId}&days=${days}`);
}

export async function fetchRecommendations(brandId: string, days = 30) {
  return request<Recommendation[]>(`/v1/recommendations?brand_id=${brandId}&days=${days}`);
}

export async function searchEvidence(params: {
  brandId: string;
  query?: string;
  provider?: string;
  sentiment?: string;
  page?: number;
  pageSize?: number;
}) {
  const searchParams = new URLSearchParams({
    brand_id: params.brandId,
    q: params.query ?? "",
    page: String(params.page ?? 1),
    page_size: String(params.pageSize ?? 20),
  });
  if (params.provider && params.provider !== "all") {
    searchParams.set("provider", params.provider);
  }
  if (params.sentiment && params.sentiment !== "all") {
    searchParams.set("sentiment", params.sentiment);
  }
  return request<EvidenceSearchResponse>(`/v1/evidence/search?${searchParams.toString()}`);
}
