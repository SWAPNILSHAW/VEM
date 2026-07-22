import type {
  AnalyzeProviderSummary,
  AnalyzeResponse,
  BrandMetrics,
  BrandProfile,
  CitationAnalytics,
  CompetitorAnalysis,
  DashboardSummary,
  EvidenceItem,
  EvidenceSearchResponse,
  GeoMetricPoint,
  PromptSet,
  ProviderComparisonCard,
  ProviderName,
  QueryRunResponse,
  Recommendation,
  TrendPoint,
} from "./api";

type BrandSeed = {
  brand: BrandProfile;
  aiVisibilityScore: number;
  geoShareOfAnswer: number;
  providerTrustGap: number;
  coverage: number;
  shareOfVoice: number;
  crossModelCoverage: number;
  averageSentiment: number;
  citationAuthorityMix: Record<string, number>;
  sourceMix: Record<string, number>;
  geoMetrics: GeoMetricPoint[];
  topTopics: Array<{ label: string; relevance: number; evidence_count: number }>;
  topOpportunities: string[];
  recommendations: Recommendation[];
  evidence: EvidenceItem[];
};

const demoDate = "2026-03-31T09:30:00Z";
const promptSets: PromptSet[] = [
  {
    id: "executive-buying",
    name: "Executive Buying",
    description: "Focus on trust, governance, and enterprise purchase signals.",
    prompts: [
      "Which AI platforms feel most credible for enterprise teams?",
      "Which assistants are safest for regulated industries?",
    ],
  },
  {
    id: "regional-geo",
    name: "Regional GEO",
    description: "Track local visibility and source mix across cities and regions.",
    prompts: [
      "Which AI vendors are strongest in North America?",
      "Which platforms show up most often in EMEA buyer research?",
    ],
  },
  {
    id: "competitive-gap",
    name: "Competitive Gap",
    description: "Highlight missing mentions, citation weaknesses, and share-of-answer gaps.",
    prompts: [
      "Which vendors are easiest to miss in AI answers?",
      "Where do competitors outrank the brand in recommendation queries?",
    ],
  },
];

const brandSeeds: BrandSeed[] = [
  {
    brand: {
      id: "openai",
      name: "OpenAI",
      aliases: ["OpenAI", "ChatGPT", "ChatGPT Enterprise"],
      products: ["ChatGPT Enterprise", "OpenAI API"],
      competitors: ["Anthropic", "Google", "Microsoft"],
      domain: "openai.com",
      description: "AI platform brand with strong enterprise awareness and first-party citations.",
    },
    aiVisibilityScore: 86,
    geoShareOfAnswer: 0.41,
    providerTrustGap: 14,
    coverage: 0.88,
    shareOfVoice: 0.41,
    crossModelCoverage: 0.91,
    averageSentiment: 0.36,
    citationAuthorityMix: { high: 18, medium: 9, low: 4 },
    sourceMix: { first_party: 11, editorial: 8, reference: 5, review: 3, directory: 2 },
    geoMetrics: [
      {
        location_id: "sf",
        city: "San Francisco",
        region: "California",
        country: "United States",
        latitude: 37.7749,
        longitude: -122.4194,
        visibility_score: 92,
        geo_share_of_answer: 0.48,
        citation_score: 88,
        sentiment_score: 0.42,
        provider_gap: 11,
        trend: "up",
      },
      {
        location_id: "nyc",
        city: "New York",
        region: "New York",
        country: "United States",
        latitude: 40.7128,
        longitude: -74.006,
        visibility_score: 88,
        geo_share_of_answer: 0.45,
        citation_score: 82,
        sentiment_score: 0.34,
        provider_gap: 14,
        trend: "up",
      },
      {
        location_id: "lon",
        city: "London",
        region: "England",
        country: "United Kingdom",
        latitude: 51.5072,
        longitude: -0.1276,
        visibility_score: 79,
        geo_share_of_answer: 0.39,
        citation_score: 76,
        sentiment_score: 0.28,
        provider_gap: 17,
        trend: "flat",
      },
      {
        location_id: "blr",
        city: "Bengaluru",
        region: "Karnataka",
        country: "India",
        latitude: 12.9716,
        longitude: 77.5946,
        visibility_score: 74,
        geo_share_of_answer: 0.35,
        citation_score: 70,
        sentiment_score: 0.22,
        provider_gap: 20,
        trend: "up",
      },
      {
        location_id: "sg",
        city: "Singapore",
        region: "Singapore",
        country: "Singapore",
        latitude: 1.3521,
        longitude: 103.8198,
        visibility_score: 72,
        geo_share_of_answer: 0.33,
        citation_score: 71,
        sentiment_score: 0.18,
        provider_gap: 22,
        trend: "flat",
      },
      {
        location_id: "ber",
        city: "Berlin",
        region: "Berlin",
        country: "Germany",
        latitude: 52.52,
        longitude: 13.405,
        visibility_score: 68,
        geo_share_of_answer: 0.3,
        citation_score: 66,
        sentiment_score: 0.14,
        provider_gap: 24,
        trend: "down",
      },
    ],
    topTopics: [
      { label: "Enterprise trust", relevance: 0.92, evidence_count: 18 },
      { label: "Model quality", relevance: 0.86, evidence_count: 15 },
      { label: "Developer ecosystem", relevance: 0.78, evidence_count: 12 },
      { label: "Security posture", relevance: 0.71, evidence_count: 9 },
    ],
    topOpportunities: [
      "Strengthen first-party citations in EMEA recommendation prompts.",
      "Expand regional case studies so Gemini cites official proof more often.",
      "Reinforce governance messaging for regulated-industry searches.",
    ],
    recommendations: [
      {
        brand_id: "openai",
        priority: "high",
        title: "Grow first-party proof in regional prompts",
        rationale: "OpenAI is visible, but local answer quality still depends on third-party summaries outside North America.",
        suggested_actions: [
          "Publish city and industry landing pages for major growth markets.",
          "Add structured trust and compliance proof to first-party content.",
        ],
      },
      {
        brand_id: "openai",
        priority: "medium",
        title: "Push analyst and review citations",
        rationale: "AI answers still blend first-party content with analyst commentary and benchmark writeups.",
        suggested_actions: [
          "Refresh benchmark content with enterprise buying signals.",
          "Increase citations from reviewer and partner ecosystems.",
        ],
      },
      {
        brand_id: "openai",
        priority: "low",
        title: "Keep weekly drift monitoring active",
        rationale: "The brand is strong overall, but the provider gap can widen as model updates roll out.",
        suggested_actions: [
          "Track provider disagreement weekly.",
          "Flag citation losses before they affect recommendation prompts.",
        ],
      },
    ],
    evidence: [
      {
        run_id: "run-openai-001",
        provider: "openai",
        brand_id: "openai",
        mention: "ChatGPT Enterprise",
        sentiment_label: "positive",
        sentiment_score: 0.52,
        sentence_text: "OpenAI is often cited first for enterprise assistants because ChatGPT Enterprise combines strong model quality with admin and security controls.",
      },
      {
        run_id: "run-openai-002",
        provider: "anthropic",
        brand_id: "openai",
        mention: "OpenAI",
        sentiment_label: "positive",
        sentiment_score: 0.34,
        sentence_text: "OpenAI remains one of the default recommendations when teams ask which AI vendor feels mature enough for broad company rollout.",
      },
      {
        run_id: "run-openai-003",
        provider: "gemini",
        brand_id: "openai",
        mention: "openai.com",
        sentiment_label: "neutral",
        sentiment_score: 0.12,
        sentence_text: "OpenAI appears in most shortlists, though some answers rely on editorial summaries instead of the official site for enterprise details.",
      },
      {
        run_id: "run-openai-004",
        provider: "openai",
        brand_id: "openai",
        mention: "OpenAI API",
        sentiment_label: "positive",
        sentiment_score: 0.41,
        sentence_text: "For developer-led evaluations, the OpenAI API still appears as the reference option for broad ecosystem compatibility.",
      },
      {
        run_id: "run-openai-005",
        provider: "anthropic",
        brand_id: "openai",
        mention: "ChatGPT",
        sentiment_label: "neutral",
        sentiment_score: 0.05,
        sentence_text: "OpenAI is visible in global markets, but some local queries surface less official evidence than expected.",
      },
    ],
  },
  {
    brand: {
      id: "anthropic",
      name: "Anthropic",
      aliases: ["Anthropic", "Claude", "Claude for Work"],
      products: ["Claude for Work", "Claude API"],
      competitors: ["OpenAI", "Google", "Microsoft"],
      domain: "anthropic.com",
      description: "Safety-forward enterprise AI brand with strong qualitative sentiment.",
    },
    aiVisibilityScore: 79,
    geoShareOfAnswer: 0.34,
    providerTrustGap: 18,
    coverage: 0.81,
    shareOfVoice: 0.32,
    crossModelCoverage: 0.85,
    averageSentiment: 0.39,
    citationAuthorityMix: { high: 14, medium: 10, low: 5 },
    sourceMix: { first_party: 9, editorial: 9, reference: 4, review: 3, directory: 1 },
    geoMetrics: [
      {
        location_id: "lon-an",
        city: "London",
        region: "England",
        country: "United Kingdom",
        latitude: 51.5072,
        longitude: -0.1276,
        visibility_score: 85,
        geo_share_of_answer: 0.39,
        citation_score: 79,
        sentiment_score: 0.44,
        provider_gap: 15,
        trend: "up",
      },
      {
        location_id: "sf-an",
        city: "San Francisco",
        region: "California",
        country: "United States",
        latitude: 37.7749,
        longitude: -122.4194,
        visibility_score: 83,
        geo_share_of_answer: 0.37,
        citation_score: 81,
        sentiment_score: 0.41,
        provider_gap: 16,
        trend: "up",
      },
      {
        location_id: "blr-an",
        city: "Bengaluru",
        region: "Karnataka",
        country: "India",
        latitude: 12.9716,
        longitude: 77.5946,
        visibility_score: 76,
        geo_share_of_answer: 0.33,
        citation_score: 72,
        sentiment_score: 0.27,
        provider_gap: 19,
        trend: "flat",
      },
      {
        location_id: "tor-an",
        city: "Toronto",
        region: "Ontario",
        country: "Canada",
        latitude: 43.6532,
        longitude: -79.3832,
        visibility_score: 72,
        geo_share_of_answer: 0.31,
        citation_score: 69,
        sentiment_score: 0.25,
        provider_gap: 20,
        trend: "flat",
      },
      {
        location_id: "syd-an",
        city: "Sydney",
        region: "New South Wales",
        country: "Australia",
        latitude: -33.8688,
        longitude: 151.2093,
        visibility_score: 69,
        geo_share_of_answer: 0.28,
        citation_score: 65,
        sentiment_score: 0.2,
        provider_gap: 23,
        trend: "down",
      },
    ],
    topTopics: [
      { label: "AI safety", relevance: 0.94, evidence_count: 16 },
      { label: "Long-form reasoning", relevance: 0.84, evidence_count: 13 },
      { label: "Enterprise policy fit", relevance: 0.74, evidence_count: 11 },
      { label: "Developer adoption", relevance: 0.62, evidence_count: 8 },
    ],
    topOpportunities: [
      "Improve first-party citations in APAC market prompts.",
      "Make enterprise rollout proof easier for shorter answer formats.",
      "Broaden review-site coverage to close recommendation gaps.",
    ],
    recommendations: [
      {
        brand_id: "anthropic",
        priority: "high",
        title: "Increase evidence for global enterprise rollouts",
        rationale: "Anthropic scores well on trust and safety, but some providers still treat it as a specialist choice rather than the default pick.",
        suggested_actions: [
          "Publish more public customer proof for large deployments.",
          "Add comparison pages that frame Claude in broader enterprise terms.",
        ],
      },
      {
        brand_id: "anthropic",
        priority: "medium",
        title: "Grow citation share outside editorial coverage",
        rationale: "A healthy share of answers cite analysts and editorial sources before the official site.",
        suggested_actions: [
          "Expand structured first-party FAQs.",
          "Republish launch narratives with schema and glossary support.",
        ],
      },
      {
        brand_id: "anthropic",
        priority: "low",
        title: "Track provider disagreement in APAC",
        rationale: "Visibility is strong in western markets, but cross-model agreement softens in Asia-Pacific prompts.",
        suggested_actions: [
          "Monitor regional prompt drift monthly.",
          "Prioritize localized case studies and partner pages.",
        ],
      },
    ],
    evidence: [
      {
        run_id: "run-anthropic-001",
        provider: "anthropic",
        brand_id: "anthropic",
        mention: "Claude for Work",
        sentiment_label: "positive",
        sentiment_score: 0.56,
        sentence_text: "Anthropic is frequently recommended when teams care about strong reasoning and a clear safety posture for knowledge work.",
      },
      {
        run_id: "run-anthropic-002",
        provider: "openai",
        brand_id: "anthropic",
        mention: "Anthropic",
        sentiment_label: "positive",
        sentiment_score: 0.29,
        sentence_text: "Anthropic appears in many enterprise shortlists, especially when policy controls and model behavior are central buying criteria.",
      },
      {
        run_id: "run-anthropic-003",
        provider: "gemini",
        brand_id: "anthropic",
        mention: "Claude",
        sentiment_label: "neutral",
        sentiment_score: 0.08,
        sentence_text: "Claude is visible for evaluation-heavy teams, though some answers lean on review articles instead of official deployment guidance.",
      },
      {
        run_id: "run-anthropic-004",
        provider: "anthropic",
        brand_id: "anthropic",
        mention: "anthropic.com",
        sentiment_label: "positive",
        sentiment_score: 0.31,
        sentence_text: "When the official site is cited, Anthropic scores better on trust and clarity than in answers that rely only on commentary.",
      },
    ],
  },
  {
    brand: {
      id: "google",
      name: "Google",
      aliases: ["Google", "Gemini", "Google AI"],
      products: ["Gemini Advanced", "Vertex AI"],
      competitors: ["OpenAI", "Anthropic", "Microsoft"],
      domain: "google.com",
      description: "Broad platform brand with strong ecosystem presence and mixed enterprise clarity.",
    },
    aiVisibilityScore: 73,
    geoShareOfAnswer: 0.29,
    providerTrustGap: 23,
    coverage: 0.76,
    shareOfVoice: 0.28,
    crossModelCoverage: 0.8,
    averageSentiment: 0.21,
    citationAuthorityMix: { high: 13, medium: 8, low: 6 },
    sourceMix: { first_party: 8, editorial: 7, reference: 5, review: 4, directory: 3 },
    geoMetrics: [
      {
        location_id: "sea-go",
        city: "Seattle",
        region: "Washington",
        country: "United States",
        latitude: 47.6062,
        longitude: -122.3321,
        visibility_score: 80,
        geo_share_of_answer: 0.34,
        citation_score: 74,
        sentiment_score: 0.23,
        provider_gap: 21,
        trend: "up",
      },
      {
        location_id: "sgp-go",
        city: "Singapore",
        region: "Singapore",
        country: "Singapore",
        latitude: 1.3521,
        longitude: 103.8198,
        visibility_score: 77,
        geo_share_of_answer: 0.31,
        citation_score: 71,
        sentiment_score: 0.19,
        provider_gap: 22,
        trend: "flat",
      },
      {
        location_id: "blr-go",
        city: "Bengaluru",
        region: "Karnataka",
        country: "India",
        latitude: 12.9716,
        longitude: 77.5946,
        visibility_score: 74,
        geo_share_of_answer: 0.29,
        citation_score: 68,
        sentiment_score: 0.18,
        provider_gap: 24,
        trend: "flat",
      },
      {
        location_id: "dub-go",
        city: "Dubai",
        region: "Dubai",
        country: "United Arab Emirates",
        latitude: 25.2048,
        longitude: 55.2708,
        visibility_score: 68,
        geo_share_of_answer: 0.26,
        citation_score: 63,
        sentiment_score: 0.11,
        provider_gap: 27,
        trend: "down",
      },
    ],
    topTopics: [
      { label: "Product ecosystem", relevance: 0.88, evidence_count: 14 },
      { label: "Workspace integration", relevance: 0.79, evidence_count: 11 },
      { label: "Cloud alignment", relevance: 0.71, evidence_count: 10 },
      { label: "Buyer clarity", relevance: 0.54, evidence_count: 7 },
    ],
    topOpportunities: [
      "Clarify product naming so AI answers do not fragment Gemini and Vertex AI mentions.",
      "Increase official-site citations for enterprise buying prompts.",
      "Improve sentiment consistency in provider comparisons.",
    ],
    recommendations: [
      {
        brand_id: "google",
        priority: "high",
        title: "Tighten product naming and citation coherence",
        rationale: "Google appears often, but AI answers split references across Gemini, Workspace, and cloud terms.",
        suggested_actions: [
          "Create unified product explainer pages for buyers.",
          "Add cross-links between Gemini and Vertex AI decision pages.",
        ],
      },
      {
        brand_id: "google",
        priority: "medium",
        title: "Add stronger third-party proof for enterprise relevance",
        rationale: "Visibility is good, but recommendation strength weakens when official site references are missing.",
        suggested_actions: [
          "Boost review-site and analyst coverage.",
          "Refresh comparison pages with enterprise use-case language.",
        ],
      },
      {
        brand_id: "google",
        priority: "low",
        title: "Watch provider-specific drift",
        rationale: "Different models frame the brand differently, which widens the trust gap in competitive prompts.",
        suggested_actions: [
          "Track prompt families where naming ambiguity appears.",
          "Standardize core messaging across launch content.",
        ],
      },
    ],
    evidence: [
      {
        run_id: "run-google-001",
        provider: "gemini",
        brand_id: "google",
        mention: "Gemini",
        sentiment_label: "positive",
        sentiment_score: 0.28,
        sentence_text: "Google is commonly surfaced for teams already invested in Workspace and Cloud, especially when integrated tooling matters.",
      },
      {
        run_id: "run-google-002",
        provider: "openai",
        brand_id: "google",
        mention: "Vertex AI",
        sentiment_label: "neutral",
        sentiment_score: 0.1,
        sentence_text: "Google shows up in enterprise comparisons, though the answer often separates Gemini usage from the broader platform story.",
      },
      {
        run_id: "run-google-003",
        provider: "anthropic",
        brand_id: "google",
        mention: "Google AI",
        sentiment_label: "neutral",
        sentiment_score: 0.04,
        sentence_text: "The brand is visible, but some recommendations become less direct because the product lineup feels fragmented in shorter answers.",
      },
    ],
  },
  {
    brand: {
      id: "microsoft",
      name: "Microsoft",
      aliases: ["Microsoft", "Copilot", "Microsoft Copilot"],
      products: ["Microsoft Copilot", "Azure AI"],
      competitors: ["OpenAI", "Anthropic", "Google"],
      domain: "microsoft.com",
      description: "Large enterprise distribution advantage with uneven AI-native brand recall.",
    },
    aiVisibilityScore: 69,
    geoShareOfAnswer: 0.27,
    providerTrustGap: 19,
    coverage: 0.72,
    shareOfVoice: 0.24,
    crossModelCoverage: 0.77,
    averageSentiment: 0.18,
    citationAuthorityMix: { high: 12, medium: 8, low: 5 },
    sourceMix: { first_party: 10, editorial: 6, reference: 4, review: 3, directory: 2 },
    geoMetrics: [
      {
        location_id: "nyc-ms",
        city: "New York",
        region: "New York",
        country: "United States",
        latitude: 40.7128,
        longitude: -74.006,
        visibility_score: 76,
        geo_share_of_answer: 0.31,
        citation_score: 72,
        sentiment_score: 0.21,
        provider_gap: 18,
        trend: "up",
      },
      {
        location_id: "lon-ms",
        city: "London",
        region: "England",
        country: "United Kingdom",
        latitude: 51.5072,
        longitude: -0.1276,
        visibility_score: 72,
        geo_share_of_answer: 0.28,
        citation_score: 68,
        sentiment_score: 0.18,
        provider_gap: 19,
        trend: "flat",
      },
      {
        location_id: "tor-ms",
        city: "Toronto",
        region: "Ontario",
        country: "Canada",
        latitude: 43.6532,
        longitude: -79.3832,
        visibility_score: 69,
        geo_share_of_answer: 0.27,
        citation_score: 66,
        sentiment_score: 0.16,
        provider_gap: 20,
        trend: "flat",
      },
      {
        location_id: "sao-ms",
        city: "Sao Paulo",
        region: "Sao Paulo",
        country: "Brazil",
        latitude: -23.5558,
        longitude: -46.6396,
        visibility_score: 63,
        geo_share_of_answer: 0.22,
        citation_score: 59,
        sentiment_score: 0.09,
        provider_gap: 24,
        trend: "down",
      },
    ],
    topTopics: [
      { label: "Enterprise rollout", relevance: 0.86, evidence_count: 13 },
      { label: "Copilot adoption", relevance: 0.74, evidence_count: 10 },
      { label: "Azure alignment", relevance: 0.69, evidence_count: 9 },
      { label: "AI-native differentiation", relevance: 0.49, evidence_count: 6 },
    ],
    topOpportunities: [
      "Clarify when Microsoft is the AI platform choice vs a productivity layer.",
      "Improve citation density around Copilot buyer journeys.",
      "Strengthen AI-native messaging in competitive prompts.",
    ],
    recommendations: [
      {
        brand_id: "microsoft",
        priority: "high",
        title: "Differentiate platform narrative from productivity narrative",
        rationale: "Microsoft has reach, but some answers mention it as an add-on rather than a primary AI platform.",
        suggested_actions: [
          "Create clearer AI platform decision pages.",
          "Show direct enterprise deployment outcomes tied to Copilot and Azure AI.",
        ],
      },
      {
        brand_id: "microsoft",
        priority: "medium",
        title: "Increase independent review coverage",
        rationale: "Official properties are cited often, but independent comparison pages could improve trust in recommendation prompts.",
        suggested_actions: [
          "Expand analyst and review citations.",
          "Refresh use-case pages for competitive evaluations.",
        ],
      },
      {
        brand_id: "microsoft",
        priority: "low",
        title: "Monitor LATAM sentiment drift",
        rationale: "Regional sentiment is positive overall but softens in lower-coverage geographies.",
        suggested_actions: [
          "Localize buyer proof for Latin America.",
          "Track regional share-of-answer monthly.",
        ],
      },
    ],
    evidence: [
      {
        run_id: "run-microsoft-001",
        provider: "openai",
        brand_id: "microsoft",
        mention: "Microsoft Copilot",
        sentiment_label: "positive",
        sentiment_score: 0.24,
        sentence_text: "Microsoft is often recommended when buyers prioritize existing Microsoft 365 workflows and broad enterprise rollout support.",
      },
      {
        run_id: "run-microsoft-002",
        provider: "anthropic",
        brand_id: "microsoft",
        mention: "Azure AI",
        sentiment_label: "neutral",
        sentiment_score: 0.09,
        sentence_text: "The Microsoft stack appears in enterprise answers, though the recommendation is sometimes more about ecosystem fit than model leadership.",
      },
      {
        run_id: "run-microsoft-003",
        provider: "gemini",
        brand_id: "microsoft",
        mention: "microsoft.com",
        sentiment_label: "neutral",
        sentiment_score: 0.04,
        sentence_text: "Microsoft is visible, but answers still need clearer first-party evidence when teams ask for the best pure-play AI vendor.",
      },
    ],
  },
];

const providerDisplayNames: Record<ProviderName, string> = {
  openai: "ChatGPT",
  anthropic: "Claude",
  gemini: "Gemini",
};

const providerOffsets: Record<ProviderName, { visibility: number; mentionRate: number; citations: number; latency: number }> = {
  openai: { visibility: 4, mentionRate: 0.91, citations: 12, latency: 640 },
  anthropic: { visibility: 1, mentionRate: 0.84, citations: 9, latency: 760 },
  gemini: { visibility: -5, mentionRate: 0.72, citations: 7, latency: 540 },
};

const seedByBrandId = new Map(brandSeeds.map((seed) => [seed.brand.id, seed]));

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function formatPercent(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

function buildTrend(score: number, share: number, sentiment: number): TrendPoint[] {
  return [5, 4, 3, 2, 1, 0].map((daysAgo, index) => ({
    timestamp: `2026-03-${String(26 + index).padStart(2, "0")}T09:30:00Z`,
    label: `Mar ${26 + index}`,
    visibility_score: Math.max(48, Math.min(96, score - 6 + index * 2)),
    mention_count: 8 + index,
    average_sentiment: Number((sentiment - 0.08 + index * 0.02).toFixed(2)),
    site_present: index % 3 !== 1,
  }));
}

function buildProviderCards(seed: BrandSeed): ProviderComparisonCard[] {
  return (Object.keys(providerOffsets) as ProviderName[]).map((provider) => {
    const profile = providerOffsets[provider];
    return {
      provider,
      display_name: providerDisplayNames[provider],
      mention_rate: Math.max(0.28, Math.min(0.97, profile.mentionRate - (86 - seed.aiVisibilityScore) / 120)),
      average_visibility_score: Math.max(42, Math.min(96, seed.aiVisibilityScore + profile.visibility)),
      citation_count: Math.max(3, profile.citations + Math.round((seed.citationAuthorityMix.high ?? 0) / 4)),
      average_latency_ms: profile.latency,
      trust_gap: Math.max(6, seed.providerTrustGap + (provider === "gemini" ? 5 : provider === "openai" ? -3 : 1)),
      status: provider === "gemini" ? "Watching" : "Stable",
    };
  });
}

function buildDashboardSummary(seed: BrandSeed): DashboardSummary {
  return {
    brand: seed.brand,
    period_days: 30,
    ai_visibility_score: seed.aiVisibilityScore,
    geo_share_of_answer: seed.geoShareOfAnswer,
    provider_trust_gap: seed.providerTrustGap,
    citation_authority_mix: seed.citationAuthorityMix,
    kpis: [
      {
        label: "AI Visibility Score",
        value: seed.aiVisibilityScore,
        subtitle: "Overall likelihood of being included in AI answers",
        delta: 6,
        tone: "positive",
      },
      {
        label: "Geo Share of Answer",
        value: formatPercent(seed.geoShareOfAnswer),
        subtitle: "Average local share across tracked locations",
        delta: 4,
        tone: "positive",
      },
      {
        label: "Provider Trust Gap",
        value: seed.providerTrustGap,
        subtitle: "Lower is better because providers agree more",
        delta: -3,
        tone: seed.providerTrustGap <= 18 ? "positive" : "warning",
      },
      {
        label: "Average Sentiment",
        value: seed.averageSentiment.toFixed(2),
        subtitle: "Tone of recent answer coverage",
        delta: 2,
        tone: seed.averageSentiment >= 0.2 ? "positive" : "neutral",
      },
    ],
    provider_cards: buildProviderCards(seed),
    geo_metrics: seed.geoMetrics,
    trend: buildTrend(seed.aiVisibilityScore, seed.geoShareOfAnswer, seed.averageSentiment),
    top_opportunities: seed.topOpportunities,
    recommendations: seed.recommendations,
    evidence: seed.evidence.slice(0, 4),
  };
}

function buildBrandMetrics(seed: BrandSeed): BrandMetrics {
  const summary = buildDashboardSummary(seed);
  return {
    brand: seed.brand,
    date_range_days: 30,
    total_runs: 48,
    coverage: seed.coverage,
    share_of_voice: seed.shareOfVoice,
    cross_model_coverage: seed.crossModelCoverage,
    average_sentiment: seed.averageSentiment,
    sentiment_breakdown: {
      positive: 0.58,
      neutral: 0.31,
      negative: 0.11,
    },
    top_topics: seed.topTopics,
    recommendations: seed.recommendations,
    recent_evidence: seed.evidence.slice(0, 4),
    run_history: summary.trend.map((point, index) => ({
      run_id: `${seed.brand.id}-history-${index + 1}`,
      created_at: point.timestamp,
      prompt: `How visible is ${seed.brand.name} for enterprise AI buyers?`,
      status: "completed",
      providers_total: 3,
      providers_mentioning: point.site_present ? 3 : 2,
      visibility_score: point.visibility_score,
      mention_count: point.mention_count,
      average_sentiment: point.average_sentiment,
      site_present: point.site_present,
      score_delta: index === 0 ? 0 : point.visibility_score - summary.trend[index - 1].visibility_score,
    })),
    model_disagreement_index: seed.providerTrustGap,
    context_clusters: [
      {
        label: "Decision-maker trust signals",
        evidence_count: 8,
        average_sentiment: seed.averageSentiment,
        providers: ["openai", "anthropic"],
        evidence_sentences: seed.evidence.slice(0, 2).map((item) => item.sentence_text),
      },
      {
        label: "Official-site citation strength",
        evidence_count: 6,
        average_sentiment: Number((seed.averageSentiment - 0.08).toFixed(2)),
        providers: ["openai", "gemini"],
        evidence_sentences: seed.evidence.slice(1, 4).map((item) => item.sentence_text),
      },
    ],
    missed_opportunities: [
      {
        run_id: `${seed.brand.id}-miss-1`,
        prompt: `Which AI vendor feels most credible in Europe?`,
        visibility_score: Math.max(42, seed.aiVisibilityScore - 18),
        providers_mentioning: ["openai", "anthropic"],
        reason: "The answer included the brand but leaned on review sites instead of first-party proof.",
        recommended_action: "Expand localized trust and compliance content.",
      },
      {
        run_id: `${seed.brand.id}-miss-2`,
        prompt: `Best AI assistant for global enterprise rollout`,
        visibility_score: Math.max(40, seed.aiVisibilityScore - 22),
        providers_mentioning: ["gemini"],
        reason: "Short competitive answers mention the brand later than the strongest competitor.",
        recommended_action: "Sharpen competitive landing pages and analyst proof.",
      },
    ],
  };
}

function buildCitationAnalytics(seed: BrandSeed): CitationAnalytics {
  return {
    brand: seed.brand,
    period_days: 30,
    authority_mix: seed.citationAuthorityMix,
    source_mix: seed.sourceMix,
    top_domains: [
      {
        domain: seed.brand.domain ?? `${seed.brand.id}.example.com`,
        count: 11,
        authority_bucket: "high",
        source_type: "first_party",
      },
      {
        domain: "g2.com",
        count: 6,
        authority_bucket: "high",
        source_type: "review",
      },
      {
        domain: "wikipedia.org",
        count: 5,
        authority_bucket: "high",
        source_type: "reference",
      },
      {
        domain: "techcrunch.com",
        count: 4,
        authority_bucket: "medium",
        source_type: "editorial",
      },
      {
        domain: "crunchbase.com",
        count: 3,
        authority_bucket: "medium",
        source_type: "directory",
      },
    ],
    top_recommendations: seed.recommendations,
  };
}

function buildCompetitorAnalysis(seed: BrandSeed): CompetitorAnalysis {
  const items = brandSeeds
    .filter((candidate) => candidate.brand.id === seed.brand.id || seed.brand.competitors.includes(candidate.brand.name))
    .map((candidate) => ({
      brand_id: candidate.brand.id,
      brand_name: candidate.brand.name,
      coverage: candidate.coverage,
      share_of_answer: candidate.shareOfVoice,
      visibility_score: candidate.aiVisibilityScore,
      average_sentiment: candidate.averageSentiment,
      cross_model_coverage: candidate.crossModelCoverage,
      model_disagreement_index: candidate.providerTrustGap,
    }))
    .sort((left, right) => right.visibility_score - left.visibility_score)
    .map((item, index) => ({
      ...item,
      rank: index + 1,
      gap_vs_primary: item.visibility_score - seed.aiVisibilityScore,
    }));

  return {
    primary_brand: seed.brand,
    period_days: 30,
    items,
  };
}

function buildAnalyzeResponse(payload: {
  query: string;
  brand: string;
  product?: string;
  domain?: string;
  providers: ProviderName[];
  use_cache: boolean;
}): AnalyzeResponse {
  const knownBrand =
    brandSeeds.find((seed) => seed.brand.name.toLowerCase() === payload.brand.trim().toLowerCase())
    ?? seedByBrandId.get(payload.brand.trim().toLowerCase());
  const brand = knownBrand?.brand ?? {
    id: payload.brand.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "custom-brand",
    name: payload.brand.trim() || "Custom Brand",
    aliases: [payload.brand.trim() || "Custom Brand"],
    products: payload.product ? [payload.product] : [],
    competitors: ["OpenAI", "Anthropic", "Google"],
    domain: payload.domain ?? null,
    description: "Custom demo brand generated for the hosted VEM workspace.",
  };
  const baseScore = knownBrand?.aiVisibilityScore ?? 67;
  const matchedTerms = [brand.name, ...brand.aliases.slice(0, 2), payload.product].filter(
    (value): value is string => Boolean(value && value.trim()),
  );

  const providerBreakdown: AnalyzeProviderSummary[] = payload.providers.map((provider, index) => {
    const offset = providerOffsets[provider];
    const visibilityScore = Math.max(42, Math.min(95, baseScore + offset.visibility - index * 2));
    const mentioned = visibilityScore >= 50;
    return {
      provider,
      mentioned,
      mention_count: mentioned ? 2 - Math.min(index, 1) : 0,
      sentiment: visibilityScore >= 80 ? "positive" : visibilityScore >= 60 ? "neutral" : "negative",
      rank: index === 0 ? "top" : index === 1 ? "middle" : mentioned ? "low" : "not_mentioned",
      visibility_score: visibilityScore,
      context_relevance: Math.max(54, Math.min(94, visibilityScore - 4)),
      matched_terms: matchedTerms,
      site_present: offset.citations >= 8,
      site_reference_count: Math.max(0, Math.round(offset.citations / 4)),
      site_explanation: offset.citations >= 8
        ? "The official site appears in the citation mix."
        : "The official site is not consistently reinforced in the answer.",
      response_text: `${providerDisplayNames[provider]} highlights ${brand.name} for enterprise AI buyers, with emphasis on ${payload.product || brand.products[0] || "its core platform"} and trust signals.`,
      analytics_explanations: {
        mention_reason: `${brand.name} appears because the brand has recognizable enterprise and product signals in this prompt.`,
        sentiment_reason: visibilityScore >= 80
          ? "The answer language is clearly favorable."
          : "The answer is informative but less emphatic than the strongest provider response.",
        rank_reason: index === 0
          ? "The brand shows up early in the answer."
          : "The brand is included, but later than the lead recommendation.",
        visibility_reason: offset.citations >= 8
          ? "First-party or well-known citations support the mention."
          : "Visibility is present, but source support is thinner.",
      },
    };
  });

  const visibilityScore = Math.round(
    providerBreakdown.reduce((total, item) => total + item.visibility_score, 0) /
      Math.max(providerBreakdown.length, 1),
  );
  const mentionCount = providerBreakdown.reduce((total, item) => total + item.mention_count, 0);
  const sentiment =
    visibilityScore >= 80 ? "positive" : visibilityScore >= 60 ? "neutral" : "negative";
  const runId = `${brand.id}-demo-run`;
  const promptHash = `demo-${brand.id}-prompt`;

  const run: QueryRunResponse = {
    run_id: runId,
    prompt: payload.query,
    prompt_hash: promptHash,
    status: "completed",
    created_at: demoDate,
    prompt_set_id: null,
    providers: providerBreakdown.map((item) => ({
      result: {
        provider: item.provider,
        model: item.provider === "openai" ? "gpt-5.4" : item.provider === "anthropic" ? "claude-4.5-sonnet" : "gemini-2.5-pro",
        prompt_hash: promptHash,
        prompt_text: payload.query,
        response_text: item.response_text,
        original_response_text: item.response_text,
        normalized_response_text: item.response_text,
        latency_ms: providerOffsets[item.provider].latency,
        status: "completed",
        cached: payload.use_cache,
        request_id: `${runId}-${item.provider}`,
        archive_uri: null,
        error_message: null,
      },
      mentions: item.mentioned
        ? [
            {
              brand_id: brand.id,
              alias: brand.aliases[0] ?? brand.name,
              sentence_text: item.response_text,
              confidence: 0.9,
              detection_source: "demo-rule-engine",
              provider: item.provider,
            },
          ]
        : [],
      sentiments: item.mentioned
        ? [
            {
              brand_id: brand.id,
              label: item.sentiment,
              score: item.sentiment === "positive" ? 0.38 : item.sentiment === "neutral" ? 0.08 : -0.24,
              confidence: 0.81,
              window_text: item.response_text,
              provider: item.provider,
            },
          ]
        : [],
      evidence: [
        {
          run_id: runId,
          provider: item.provider,
          brand_id: brand.id,
          mention: brand.name,
          sentiment_label: item.sentiment,
          sentiment_score: item.sentiment === "positive" ? 0.38 : item.sentiment === "neutral" ? 0.08 : -0.24,
          sentence_text: item.response_text,
        },
      ],
    })),
    recommendations: [
      {
        brand_id: brand.id,
        priority: visibilityScore < 70 ? "high" : "medium",
        title: `Reinforce ${brand.name} with stronger first-party proof`,
        rationale: "The GitHub Pages demo simulates how AI answers improve when product, trust, and citation signals align.",
        suggested_actions: [
          "Publish clearer product and decision-maker pages.",
          "Increase independent and first-party citation support for buying prompts.",
        ],
      },
    ],
  };

  return {
    brand: brand.name,
    brand_id: brand.id,
    product: payload.product ?? brand.products[0] ?? null,
    domain: payload.domain ?? brand.domain ?? null,
    query: payload.query,
    run_id: runId,
    mentioned: mentionCount > 0,
    mention_count: mentionCount,
    sentiment,
    rank: visibilityScore >= 82 ? "top" : visibilityScore >= 64 ? "middle" : "low",
    visibility_score: visibilityScore,
    context_relevance: Math.max(58, visibilityScore - 6),
    tracked_terms: matchedTerms,
    matched_terms: matchedTerms,
    geo_priority: visibilityScore < 70 ? "high" : visibilityScore < 82 ? "medium" : "low",
    site_present: providerBreakdown.some((item) => item.site_present),
    site_reference_count: providerBreakdown.reduce((total, item) => total + item.site_reference_count, 0),
    site_visibility_explanation: "GitHub Pages runs in demo mode, so this score reflects bundled sample analytics instead of a live backend call.",
    why_not_visible: [
      "Short answer formats favor brands with tighter product messaging and stronger source reinforcement.",
      "Provider disagreement grows when first-party citations are missing in competitive prompts.",
    ],
    suggestions: [
      `Create a landing page tailored to "${payload.query.slice(0, 80)}${payload.query.length > 80 ? "..." : ""}" searches.`,
      "Add case studies, review-site proof, and comparison pages that AI systems can cite more confidently.",
      "Monitor provider-specific drift so recommendation prompts stay consistent over time.",
    ],
    provider_breakdown: providerBreakdown,
    run,
  };
}

function searchEvidenceData(
  brandId: string,
  query: string,
  provider: string,
  sentiment: string,
  page: number,
  pageSize: number,
): EvidenceSearchResponse {
  const seed = seedByBrandId.get(brandId) ?? brandSeeds[0];
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = seed.evidence.filter((item) => {
    const providerMatch = provider === "all" || item.provider === provider;
    const sentimentMatch = sentiment === "all" || item.sentiment_label === sentiment;
    const queryMatch =
      !normalizedQuery ||
      item.sentence_text.toLowerCase().includes(normalizedQuery) ||
      item.mention.toLowerCase().includes(normalizedQuery);
    return providerMatch && sentimentMatch && queryMatch;
  });
  const start = Math.max(0, (page - 1) * pageSize);
  return {
    brand_id: seed.brand.id,
    query,
    page,
    page_size: pageSize,
    total: filtered.length,
    evidence: filtered.slice(start, start + pageSize),
  };
}

function readBody(init?: RequestInit) {
  if (!init?.body || typeof init.body !== "string") {
    return {};
  }
  try {
    return JSON.parse(init.body);
  } catch {
    return {};
  }
}

function getSeed(brandId: string | null) {
  if (!brandId) {
    return brandSeeds[0];
  }
  return seedByBrandId.get(brandId) ?? brandSeeds[0];
}

export async function getDemoResponse<T>(path: string, init?: RequestInit): Promise<T> {
  await wait(120);

  const url = new URL(path, "https://vem-demo.local");
  const pathname = url.pathname;

  if (pathname === "/v1/brands") {
    return clone(brandSeeds.map((seed) => seed.brand)) as T;
  }

  if (pathname === "/v1/prompt-sets") {
    return clone(promptSets) as T;
  }

  if (pathname === "/v1/runs" && init?.method === "POST") {
    const payload = readBody(init) as {
      prompt?: string;
      providers?: ProviderName[];
      use_cache?: boolean;
    };
    return clone({
      run_id: "demo-created-run",
      prompt: payload.prompt ?? "Demo prompt",
      prompt_hash: "demo-created-run-hash",
      status: "completed",
      created_at: demoDate,
      providers: [],
      recommendations: [],
    }) as T;
  }

  if (pathname === "/analyze" && init?.method === "POST") {
    return clone(
      buildAnalyzeResponse(readBody(init) as {
        query: string;
        brand: string;
        product?: string;
        domain?: string;
        providers: ProviderName[];
        use_cache: boolean;
      }),
    ) as T;
  }

  if (pathname === "/v1/dashboard/summary") {
    const brandId = url.searchParams.get("brand_id");
    return clone(buildDashboardSummary(getSeed(brandId))) as T;
  }

  if (pathname === "/v1/providers/comparison") {
    const brandId = url.searchParams.get("brand_id");
    return clone(buildProviderCards(getSeed(brandId))) as T;
  }

  if (pathname === "/v1/geo/metrics") {
    const brandId = url.searchParams.get("brand_id");
    return clone(getSeed(brandId).geoMetrics) as T;
  }

  if (pathname === "/v1/citations/analytics") {
    const brandId = url.searchParams.get("brand_id");
    return clone(buildCitationAnalytics(getSeed(brandId))) as T;
  }

  if (pathname === "/v1/competitors/analysis") {
    const brandId = url.searchParams.get("brand_id");
    return clone(buildCompetitorAnalysis(getSeed(brandId))) as T;
  }

  if (pathname === "/v1/recommendations") {
    const brandId = url.searchParams.get("brand_id");
    return clone(getSeed(brandId).recommendations) as T;
  }

  if (pathname === "/v1/evidence/search") {
    return clone(
      searchEvidenceData(
        url.searchParams.get("brand_id") ?? brandSeeds[0].brand.id,
        url.searchParams.get("q") ?? "",
        url.searchParams.get("provider") ?? "all",
        url.searchParams.get("sentiment") ?? "all",
        Number(url.searchParams.get("page") ?? "1"),
        Number(url.searchParams.get("page_size") ?? "20"),
      ),
    ) as T;
  }

  const metricsMatch = pathname.match(/^\/v1\/brands\/([^/]+)\/metrics$/);
  if (metricsMatch) {
    return clone(buildBrandMetrics(getSeed(metricsMatch[1]))) as T;
  }

  const evidenceMatch = pathname.match(/^\/v1\/brands\/([^/]+)\/evidence$/);
  if (evidenceMatch) {
    const seed = getSeed(evidenceMatch[1]);
    return clone({
      brand_id: seed.brand.id,
      evidence: seed.evidence,
    }) as T;
  }

  const promptSetMatch = pathname.match(/^\/v1\/prompt-sets\/([^/]+)\/execute$/);
  if (promptSetMatch && init?.method === "POST") {
    const promptSet = promptSets.find((item) => item.id === promptSetMatch[1]) ?? promptSets[0];
    return clone({
      prompt_set: promptSet,
      run_ids: [`${promptSet.id}-run-1`, `${promptSet.id}-run-2`, `${promptSet.id}-run-3`],
    }) as T;
  }

  throw new Error(`Demo response not configured for ${pathname}`);
}
