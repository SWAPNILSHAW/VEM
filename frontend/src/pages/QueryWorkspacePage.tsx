import {
  startTransition,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery } from "@tanstack/react-query";

import { EvidenceTimeline } from "../components/EvidenceTimeline";
import { InsightCard } from "../components/InsightCard";
import { PageSkeleton } from "../components/PageSkeleton";
import { ProviderComparisonTable } from "../components/ProviderComparisonTable";
import { VisibilityGauge } from "../components/VisibilityGauge";
import { WhyNotVisiblePanel } from "../components/WhyNotVisiblePanel";
import { Badge, Button, Card, Tabs, Tooltip } from "../components/ui";
import { analyzeBrand, executePromptSet, fetchBrands, fetchPromptSets } from "../lib/api";
import ReactECharts from "../lib/echarts";
import type { AnalyzeResponse, BrandProfile, ProviderName } from "../lib/api";
import { recordRecentBrandId, sortBrandsByRecent } from "../lib/recentBrands";
import { providerLabels } from "../lib/vemPro";
import { useUIStore } from "../store/uiStore";
import type { QueryHistoryEntry } from "../store/uiStore";

type DetailTab = "evidence" | "raw";

const STREAM_STEPS = [
  "Sending the query to each provider",
  "Detecting mentions and official-site signals",
  "Scoring visibility, relevance, and sentiment",
  "Turning evidence into recommended actions",
];

function buildSuggestedPrompt(input: {
  brand: string;
  product: string;
  location: string;
  competitors: string;
  promptSetName: string;
}) {
  const productPart = input.product ? ` with a focus on ${input.product}` : "";
  const competitorPart = input.competitors ? ` Compare its visibility against ${input.competitors}.` : "";
  const promptSetPart = input.promptSetName ? ` Use a ${input.promptSetName} lens when explaining the results.` : "";
  return `Ask how ${input.brand}${productPart} appears inside AI-generated answers for decision-makers in ${input.location}. Explain whether the brand is mentioned early, how positively it is framed, whether the official website is cited, and what should change next.${competitorPart}${promptSetPart}`;
}

function buildInsightCards(data: AnalyzeResponse) {
  const missingProviders = data.provider_breakdown.filter((item) => !item.mentioned);
  const negativeProviders = data.provider_breakdown.filter((item) => item.sentiment === "negative");
  const weakContextProviders = data.provider_breakdown.filter((item) => item.context_relevance < 55);
  const insights: Array<{
    title: string;
    description: string;
    severity: "high" | "medium" | "low";
    action?: string;
  }> = [];

  if (missingProviders.length > 0) {
    insights.push({
      title: `You are not visible in ${missingProviders.map((item) => providerLabels[item.provider]).join(" and ")}`,
      description: `Those providers did not surface ${data.brand} at all in this run, which lowers discoverability before users ever compare options.`,
      severity: "high",
      action: "Strengthen first-party references",
    });
  }

  if (negativeProviders.length > 0) {
    insights.push({
      title: "Negative sentiment detected",
      description: `${negativeProviders.map((item) => providerLabels[item.provider]).join(" and ")} returned language that trends negative for the tracked mention windows.`,
      severity: "high",
      action: "Review the evidence timeline",
    });
  }

  if (!data.site_present) {
    insights.push({
      title: "Official site authority is weak",
      description: "The run did not reliably reinforce the official domain, which makes it harder for the answer to cite you as the canonical source.",
      severity: "medium",
      action: "Improve citation footprint",
    });
  }

  if (weakContextProviders.length > 0) {
    insights.push({
      title: "Context relevance is lagging",
      description: `${weakContextProviders.map((item) => providerLabels[item.provider]).join(" and ")} are seeing the brand, but not strongly in the exact intent space the user asked about.`,
      severity: "medium",
      action: "Tune message to intent",
    });
  }

  if (insights.length === 0) {
    insights.push({
      title: "Visibility is landing cleanly",
      description: `${data.brand} was surfaced consistently with supportive tone and stronger query alignment across the selected providers.`,
      severity: "low",
      action: "Export this run",
    });
  }

  return insights.slice(0, 4);
}

function exportJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function formatHistoryTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function joinWithAnd(values: string[]) {
  if (values.length <= 1) return values[0] ?? "";
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values[values.length - 1]}`;
}

function humanizeLabel(value: string) {
  return value.replace(/_/g, " ");
}

function buildCopilotNarrative(data: AnalyzeResponse) {
  const mentionedProviders = data.provider_breakdown.filter((item) => item.mentioned);
  const missingProviders = data.provider_breakdown.filter((item) => !item.mentioned);
  if (data.provider_breakdown.length === 0) {
    return {
      headline: `${data.brand} has no provider evidence yet`,
      summary: "The run finished without provider payloads, so the workspace cannot explain model-by-model visibility.",
      siteSignal: "No official-site signal is available because no provider responses were captured.",
      nextMove: "Next priority: rerun the scan with at least one provider selected so the copilot can produce evidence-backed insights.",
    };
  }
  const strongestProvider = [...data.provider_breakdown].sort((left, right) => right.visibility_score - left.visibility_score)[0];
  const weakestProvider = [...data.provider_breakdown].sort((left, right) => left.visibility_score - right.visibility_score)[0];
  const siteSignal = data.site_present
    ? `The official site was reinforced ${data.site_reference_count} time${data.site_reference_count === 1 ? "" : "s"}, which improves trust and citation quality.`
    : "The official site did not show up reliably, so the answer layer has weaker first-party authority to lean on.";

  let headline = `${data.brand} is building strong AI visibility`;
  if (data.visibility_score < 45) {
    headline = `${data.brand} is being missed in important AI answers`;
  } else if (data.visibility_score < 75) {
    headline = `${data.brand} is present, but the visibility is uneven`;
  }

  const summary = mentionedProviders.length === data.provider_breakdown.length
    ? `${data.brand} appeared across all selected providers with ${humanizeLabel(data.sentiment)} sentiment overall. ${providerLabels[strongestProvider.provider]} is currently showing the clearest visibility pattern.`
    : `${data.brand} appeared in ${mentionedProviders.length} of ${data.provider_breakdown.length} selected providers. ${missingProviders.length > 0 ? `${joinWithAnd(missingProviders.map((item) => providerLabels[item.provider]))} did not surface the brand, which creates immediate exposure gaps.` : ""}`;

  let nextMove = `Next priority: protect the strongest signal in ${providerLabels[strongestProvider.provider]} while raising weaker visibility in ${providerLabels[weakestProvider.provider]}.`;
  if (!data.site_present) {
    nextMove = "Next priority: strengthen first-party authority so the official domain shows up more consistently in AI answers.";
  } else if (data.geo_priority === "high") {
    nextMove = "Next priority: act quickly on the current gaps before the weak answer pattern becomes the default recommendation path.";
  }

  return {
    headline,
    summary,
    siteSignal,
    nextMove,
  };
}

function buildRunPulse(data: AnalyzeResponse) {
  if (data.provider_breakdown.length === 0) {
    return [
      {
        label: "Coverage",
        value: "0/0",
        note: "no provider payloads returned",
      },
      {
        label: "Best model",
        value: "--",
        note: "not available",
      },
      {
        label: "Weakest model",
        value: "--",
        note: "not available",
      },
      {
        label: "Site authority",
        value: "Missing",
        note: "no provider evidence returned",
      },
    ];
  }
  const strongestProvider = [...data.provider_breakdown].sort((left, right) => right.visibility_score - left.visibility_score)[0];
  const weakestProvider = [...data.provider_breakdown].sort((left, right) => left.visibility_score - right.visibility_score)[0];
  const mentionedProviders = data.provider_breakdown.filter((item) => item.mentioned).length;

  return [
    {
      label: "Coverage",
      value: `${mentionedProviders}/${data.provider_breakdown.length}`,
      note: "providers mentioning the brand",
    },
    {
      label: "Best model",
      value: providerLabels[strongestProvider.provider],
      note: `${strongestProvider.visibility_score} visibility`,
    },
    {
      label: "Weakest model",
      value: providerLabels[weakestProvider.provider],
      note: `${weakestProvider.visibility_score} visibility`,
    },
    {
      label: "Site authority",
      value: data.site_present ? "Present" : "Missing",
      note: data.site_present ? `${data.site_reference_count} official references` : "first-party source not reinforced",
    },
  ];
}

export function QueryWorkspacePage() {
  const { data: brands = [], isLoading: brandsLoading } = useQuery({
    queryKey: ["brands"],
    queryFn: fetchBrands,
  });
  const { data: promptSets = [], isLoading: promptSetsLoading } = useQuery({
    queryKey: ["promptSets"],
    queryFn: fetchPromptSets,
  });

  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brand, setBrand] = useState("OpenAI");
  const [product, setProduct] = useState("");
  const [location, setLocation] = useState("San Francisco, California, United States");
  const [competitors, setCompetitors] = useState("Anthropic, Google");
  const [selectedPromptSet, setSelectedPromptSet] = useState("");
  const [queryText, setQueryText] = useState("");
  const [domain, setDomain] = useState("");
  const [useCache, setUseCache] = useState(true);
  const [advancedControlsOpen, setAdvancedControlsOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("evidence");
  const [streamStep, setStreamStep] = useState(0);
  const [revealedStage, setRevealedStage] = useState(0);
  const [queryIsCustom, setQueryIsCustom] = useState(false);
  const selectedProviders = useUIStore((state) => state.selectedProviders);
  const toggleSelectedProvider = useUIStore((state) => state.toggleSelectedProvider);
  const setSelectedProviders = useUIStore((state) => state.setSelectedProviders);
  const activeProviderFilter = useUIStore((state) => state.workspaceProviderFilter);
  const setWorkspaceProviderFilter = useUIStore((state) => state.setWorkspaceProviderFilter);
  const rawResponsesOpen = useUIStore((state) => state.rawResponsesOpen);
  const toggleRawResponses = useUIStore((state) => state.toggleRawResponses);
  const queryHistory = useUIStore((state) => state.queryHistory);
  const addQueryHistory = useUIStore((state) => state.addQueryHistory);
  const removeQueryHistory = useUIStore((state) => state.removeQueryHistory);

  useEffect(() => {
    if (!brand && orderedBrands[0]) {
      setBrand(orderedBrands[0].name);
    }
  }, [brand, orderedBrands]);

  const selectedBrandProfile = useMemo<BrandProfile | undefined>(
    () =>
      orderedBrands.find((item) => item.name.toLowerCase() === brand.trim().toLowerCase())
      ?? orderedBrands.find((item) => item.id === brand.trim().toLowerCase()),
    [brand, orderedBrands],
  );

  useEffect(() => {
    if (selectedBrandProfile?.products?.[0] && !product) {
      setProduct(selectedBrandProfile.products[0]);
    }
  }, [product, selectedBrandProfile]);

  useEffect(() => {
    if (selectedBrandProfile?.domain) {
      setDomain(selectedBrandProfile.domain);
    }
  }, [selectedBrandProfile?.domain]);

  const promptSetName = useMemo(
    () => promptSets.find((item) => item.id === selectedPromptSet)?.name ?? "",
    [promptSets, selectedPromptSet],
  );
  const suggestedPrompt = useMemo(
    () => buildSuggestedPrompt({ brand, product, location, competitors, promptSetName }),
    [brand, competitors, location, product, promptSetName],
  );
  const deferredQuery = useDeferredValue(queryText);

  useEffect(() => {
    if (!queryIsCustom) {
      setQueryText(suggestedPrompt);
    }
  }, [queryIsCustom, suggestedPrompt]);

  const analyzeMutation = useMutation({
    mutationFn: (payload: {
      query: string;
      brand: string;
      product?: string;
      domain?: string;
      providers: ProviderName[];
      use_cache: boolean;
    }) => analyzeBrand(payload),
    onSuccess: (data) => {
      recordRecentBrandId(data.brand_id);
      addQueryHistory({
        brand: data.brand,
        query: queryText,
        product: product || undefined,
        domain: domain || undefined,
        providers: selectedProviders,
      });
      setWorkspaceProviderFilter("all");
      setDetailTab("evidence");
      toggleRawResponses(false);
    },
  });

  const promptSetMutation = useMutation({
    mutationFn: (promptSetId: string) => executePromptSet(promptSetId, 3),
  });

  useEffect(() => {
    if (!analyzeMutation.isPending) return undefined;
    setStreamStep(0);
    const interval = window.setInterval(() => {
      setStreamStep((current) => (current + 1) % STREAM_STEPS.length);
    }, 900);
    return () => window.clearInterval(interval);
  }, [analyzeMutation.isPending]);

  useEffect(() => {
    if (!analyzeMutation.data) return undefined;

    setRevealedStage(1);
    const timers = [450, 900, 1350, 1800].map((delay, index) =>
      window.setTimeout(() => {
        startTransition(() => setRevealedStage(index + 2));
      }, delay),
    );

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [analyzeMutation.data]);

  const runAnalysis = useEffectEvent(() => {
    const finalQuery = queryText.trim() || suggestedPrompt;
    analyzeMutation.mutate({
      query: finalQuery,
      brand,
      product: product.trim() || selectedBrandProfile?.products?.[0] || undefined,
      domain: domain.trim() || selectedBrandProfile?.domain || undefined,
      providers: selectedProviders,
      use_cache: useCache,
    });
  });

  const applyHistoryEntry = useEffectEvent((entry: QueryHistoryEntry) => {
    setBrand(entry.brand);
    setProduct(entry.product ?? "");
    setDomain(entry.domain ?? "");
    setSelectedProviders(entry.providers);
    setQueryText(entry.query);
    setQueryIsCustom(true);
  });

  const currentResult = analyzeMutation.data;
  const copilotNarrative = useMemo(
    () => (currentResult ? buildCopilotNarrative(currentResult) : null),
    [currentResult],
  );
  const insightCards = useMemo(
    () => (currentResult ? buildInsightCards(currentResult) : []),
    [currentResult],
  );
  const runPulse = useMemo(
    () => (currentResult ? buildRunPulse(currentResult) : []),
    [currentResult],
  );

  const summaryMetrics = useMemo(() => {
    if (!currentResult) return [];
    return [
      {
        label: "Mentions",
        value: String(currentResult.mention_count),
        help: "Total times the tracked brand or product was detected across provider responses.",
      },
      {
        label: "Sentiment",
        value: currentResult.sentiment,
        help: "Average tone of the mention windows tied to your brand in this run.",
      },
      {
        label: "Context relevance",
        value: `${currentResult.context_relevance}%`,
        help: "How well the brand mention matched the actual intent and phrasing of the prompt.",
      },
      {
        label: "Site presence",
        value: currentResult.site_present ? `${currentResult.site_reference_count} refs` : "Missing",
        help: "Whether the official site appears as evidence in the provider answers.",
      },
      {
        label: "Priority",
        value: currentResult.geo_priority,
        help: "Suggested urgency based on the visibility pattern and evidence quality in this run.",
      },
    ];
  }, [currentResult]);

  const heatmapOption = useMemo(() => {
    if (!currentResult) return undefined;
    const axes = ["Visibility", "Relevance", "Site authority", "Mention certainty"];
    const rows = currentResult.provider_breakdown;
    const data = rows.flatMap((item, rowIndex) => [
      [0, rowIndex, item.visibility_score],
      [1, rowIndex, item.context_relevance],
      [2, rowIndex, item.site_present ? Math.min(100, item.site_reference_count * 25) : 10],
      [3, rowIndex, item.mentioned ? 100 : 0],
    ]);

    return {
      grid: { left: 92, right: 20, top: 16, bottom: 32 },
      tooltip: {
        position: "top" as const,
      },
      xAxis: {
        type: "category" as const,
        data: axes,
        axisLabel: { color: "#a9b6c8" },
      },
      yAxis: {
        type: "category" as const,
        data: rows.map((item) => providerLabels[item.provider]),
        axisLabel: { color: "#a9b6c8" },
      },
      visualMap: {
        min: 0,
        max: 100,
        calculable: false,
        orient: "horizontal" as const,
        left: "center",
        bottom: 0,
        inRange: {
          color: ["#2b3140", "#f5b942", "#18c29c"],
        },
        textStyle: { color: "#a9b6c8" },
      },
      series: [
        {
          type: "heatmap" as const,
          data,
          label: { show: true, color: "#f3f7fb" },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: "rgba(0, 0, 0, 0.35)",
            },
          },
        },
      ],
    };
  }, [currentResult]);

  const timelineItems = useMemo(() => {
    if (!currentResult) return [];
    return currentResult.run.providers.flatMap((payload) =>
      payload.evidence.map((item, index) => ({
        id: `${payload.result.provider}-${index}-${item.run_id}`,
        provider: payload.result.provider,
        sentimentLabel: item.sentiment_label,
        sentimentScore: item.sentiment_score,
        text: item.sentence_text,
        runId: item.run_id,
        createdAt: currentResult.run.created_at,
        tag: item.mention,
      })),
    );
  }, [currentResult]);

  const filteredRawResponses = useMemo(() => {
    if (!currentResult) return [];
    return activeProviderFilter === "all"
      ? currentResult.run.providers
      : currentResult.run.providers.filter((item) => item.result.provider === activeProviderFilter);
  }, [activeProviderFilter, currentResult]);

  if ((brandsLoading || promptSetsLoading) && orderedBrands.length === 0) {
    return <PageSkeleton title="Loading AI visibility copilot" cards={3} />;
  }

  return (
    <div className="page-stack">
      <div className="copilot-workspace-grid">
        <div className="copilot-workspace-main">
          <Card
            surface="solid"
            padding="lg"
            className="query-composer-card"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Copilot query</p>
                  <h2 className="panel-title">Ask the AI visibility copilot</h2>
                </div>
                <Badge variant="info">Minimal scan workflow</Badge>
              </div>
            )}
          >
            <div className="ai-query-bar">
              <div className="query-composer-meta">
                <label className="field-block query-brand-field">
                  <span>Tracked brand</span>
                  <input
                    className="field"
                    value={brand}
                    onChange={(event) => setBrand(event.target.value)}
                    list="brand-list"
                  />
                  <datalist id="brand-list">
                    {orderedBrands.map((item) => (
                      <option key={item.id} value={item.name} />
                    ))}
                  </datalist>
                </label>
                <div className="query-composer-hint">
                  <span className="copilot-label">Selected providers</span>
                  <strong>{selectedProviders.length} models active</strong>
                  <p>Keep the prompt simple here. Open advanced controls only when you need tighter targeting.</p>
                </div>
              </div>

              <textarea
                value={queryText}
                onChange={(event) => {
                  setQueryIsCustom(true);
                  setQueryText(event.target.value);
                }}
                className="ai-query-input"
                placeholder="Ask how your brand appears in AI..."
                rows={4}
              />
              <div className="ai-query-footer">
                <div className="provider-toggle-stack">
                  {(["openai", "anthropic", "gemini"] as ProviderName[]).map((provider) => (
                    <button
                      key={provider}
                      type="button"
                      className={`provider-toggle ${selectedProviders.includes(provider) ? "provider-toggle-active" : ""}`}
                      onClick={() => toggleSelectedProvider(provider)}
                    >
                      <span className={`provider-mark provider-mark-${provider}`}>{providerLabels[provider].slice(0, 2)}</span>
                      <span>{providerLabels[provider]}</span>
                    </button>
                  ))}
                </div>
                <label className="field-inline">
                  <input type="checkbox" checked={useCache} onChange={(event) => setUseCache(event.target.checked)} />
                  <span>Reuse cached runs when available</span>
                </label>
              </div>

              <div className="action-row">
                <Button
                  variant="ghost"
                  onClick={() => setAdvancedControlsOpen((current) => !current)}
                >
                  {advancedControlsOpen ? "Hide advanced controls" : "Refine inputs"}
                </Button>
                <Button variant="gradient" onClick={runAnalysis} disabled={analyzeMutation.isPending}>
                  {analyzeMutation.isPending ? "Running copilot analysis..." : "Run AI visibility scan"}
                </Button>
                {currentResult ? (
                  <Button
                    variant="ghost"
                    onClick={() => exportJson(`vem-run-${currentResult.run_id}.json`, currentResult)}
                  >
                    Export JSON
                  </Button>
                ) : null}
              </div>

              <AnimatePresence initial={false}>
                {advancedControlsOpen ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="advanced-controls-panel"
                  >
                    <div className="query-config-grid">
                      <label className="field-block">
                        <span>Primary product</span>
                        <input className="field" value={product} onChange={(event) => setProduct(event.target.value)} />
                      </label>

                      <label className="field-block">
                        <span>Official domain</span>
                        <input className="field" value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="brand.com" />
                      </label>

                      <label className="field-block">
                        <span>Intent geography</span>
                        <input className="field" value={location} onChange={(event) => setLocation(event.target.value)} />
                      </label>

                      <label className="field-block">
                        <span>Competitor context</span>
                        <input className="field" value={competitors} onChange={(event) => setCompetitors(event.target.value)} />
                      </label>

                      <label className="field-block">
                        <span>Prompt lens</span>
                        <select className="field" value={selectedPromptSet} onChange={(event) => setSelectedPromptSet(event.target.value)}>
                          <option value="">Copilot default</option>
                          {promptSets.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="advanced-controls-actions">
                        <span className="copilot-label">Batch execution</span>
                        <p className="side-note">Use saved prompt suites only when you want broader benchmarking, not for the normal chat workflow.</p>
                        <Button
                          variant="ghost"
                          onClick={() => selectedPromptSet && promptSetMutation.mutate(selectedPromptSet)}
                          disabled={!selectedPromptSet || promptSetMutation.isPending}
                        >
                          {promptSetMutation.isPending ? "Running prompt set..." : "Run saved prompt set"}
                        </Button>
                      </div>
                    </div>

                    <div className="query-prompt-preview">
                      <span className="copilot-label">Suggested framing</span>
                      <p>{deferredQuery || suggestedPrompt}</p>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </Card>

          <AnimatePresence>
            {analyzeMutation.isPending ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <Card surface="glass" padding="lg" className="stream-panel">
                  <div className="stream-panel-head">
                    <div>
                      <p className="eyebrow">Live analysis</p>
                      <h3 className="section-title">Copilot is building the answer</h3>
                    </div>
                    <Badge variant="info">Streaming simulation</Badge>
                  </div>
                  <div className="stream-steps">
                    {STREAM_STEPS.map((step, index) => (
                      <div
                        key={step}
                        className={`stream-step ${index <= streamStep ? "stream-step-active" : ""}`}
                      >
                        <span className="stream-step-dot" />
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {analyzeMutation.isError ? (
            <div className="callout critical">
              {(analyzeMutation.error as Error).message || "Analysis failed."}
            </div>
          ) : null}

          {promptSetMutation.data ? (
            <div className="callout success">
              Prompt set completed. Run IDs: {promptSetMutation.data.run_ids.join(", ")}
            </div>
          ) : null}

          {currentResult ? (
            <>
              {revealedStage >= 1 ? (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="workspace-summary-grid">
                    <VisibilityGauge score={currentResult.visibility_score} />
                    <Card
                      surface="glass"
                      padding="lg"
                      header={(
                        <div className="section-head">
                          <div>
                            <p className="eyebrow">Copilot answer</p>
                            <h3 className="section-title">{copilotNarrative?.headline ?? `${currentResult.brand} visibility snapshot`}</h3>
                          </div>
                          <Badge variant={currentResult.mentioned ? "success" : "danger"}>
                            {currentResult.mentioned ? "Mentioned in run" : "Missing in run"}
                          </Badge>
                        </div>
                      )}
                    >
                      <div className="copilot-answer-block">
                        <p>{copilotNarrative?.summary}</p>
                        <p>{copilotNarrative?.siteSignal}</p>
                        <p>{copilotNarrative?.nextMove}</p>
                      </div>
                      <div className="summary-metric-grid">
                        {summaryMetrics.map((metric) => (
                          <div key={metric.label} className="summary-metric-card">
                            <Tooltip content={metric.help}>
                              <span className="summary-metric-label">{metric.label}</span>
                            </Tooltip>
                            <strong>{metric.value}</strong>
                          </div>
                        ))}
                      </div>
                      <div className="summary-note">
                        <p>{currentResult.site_visibility_explanation}</p>
                        <div className="summary-badges">
                          <Badge variant="neutral">{humanizeLabel(currentResult.rank)}</Badge>
                          <Badge variant="neutral">{humanizeLabel(currentResult.geo_priority)} priority</Badge>
                          {currentResult.matched_terms.map((term) => (
                            <Badge key={term} variant="neutral">{term}</Badge>
                          ))}
                        </div>
                      </div>
                    </Card>
                  </div>
                </motion.div>
              ) : null}

              {revealedStage >= 2 ? (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="insight-grid">
                    <div className="insight-grid-cards">
                      {insightCards.map((insight) => (
                        <InsightCard
                          key={insight.title}
                          title={insight.title}
                          description={insight.description}
                          severity={insight.severity}
                          action={insight.action}
                          onAction={() => {
                            if (insight.title.includes("Negative sentiment")) {
                              setDetailTab("evidence");
                            }
                            if (insight.title.includes("visible in")) {
                              setWorkspaceProviderFilter("all");
                            }
                            if (insight.title.includes("Export")) {
                              exportJson(`vem-run-${currentResult.run_id}.json`, currentResult);
                            }
                          }}
                        />
                      ))}
                    </div>
                    <WhyNotVisiblePanel data={currentResult} />
                  </div>
                </motion.div>
              ) : null}

              {revealedStage >= 3 ? (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="workspace-analysis-grid">
                    <ProviderComparisonTable
                      summaries={currentResult.provider_breakdown}
                      payloads={currentResult.run.providers}
                      activeProvider={activeProviderFilter}
                      onProviderChange={setWorkspaceProviderFilter}
                      onJumpToResponse={(provider) => {
                        setWorkspaceProviderFilter(provider);
                        setDetailTab("raw");
                        toggleRawResponses(true);
                      }}
                    />
                    <Card
                      surface="glass"
                      padding="lg"
                      header={(
                        <div className="section-head">
                          <div>
                            <p className="eyebrow">Signal heatmap</p>
                            <h3 className="section-title">Visibility vs relevance vs authority</h3>
                          </div>
                          <Badge variant="neutral">Explainable scoring</Badge>
                        </div>
                      )}
                    >
                      {heatmapOption ? <ReactECharts option={heatmapOption} style={{ height: 320 }} /> : null}
                    </Card>
                  </div>
                </motion.div>
              ) : null}

              {revealedStage >= 4 ? (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="workspace-detail-grid">
                    <Card
                      surface="solid"
                      padding="lg"
                      header={(
                        <div className="section-head">
                          <div>
                            <p className="eyebrow">Action queue</p>
                            <h3 className="section-title">What to do next</h3>
                          </div>
                          <Badge variant={currentResult.geo_priority === "high" ? "danger" : currentResult.geo_priority === "medium" ? "warning" : "success"}>
                            {currentResult.geo_priority} priority
                          </Badge>
                        </div>
                      )}
                    >
                      <div className="recommendation-list">
                        {currentResult.suggestions.map((item, index) => (
                          <div key={`${item}-${index}`} className="recommendation-row">
                            <span className="recommendation-index">{index + 1}</span>
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card
                      surface="glass"
                      padding="lg"
                      header={(
                        <div className="section-head">
                          <div>
                            <p className="eyebrow">Response detail</p>
                            <h3 className="section-title">Evidence and raw model output</h3>
                          </div>
                          <Tabs
                            items={[
                              { value: "evidence", label: "Evidence" },
                              { value: "raw", label: "Raw responses" },
                            ]}
                            value={detailTab}
                            onChange={(value) => {
                              setDetailTab(value);
                              if (value === "raw") {
                                toggleRawResponses(true);
                              }
                            }}
                          />
                        </div>
                      )}
                    >
                      {detailTab === "evidence" ? (
                        <EvidenceTimeline
                          title="Mention windows from the current run"
                          items={timelineItems}
                          activeProvider={activeProviderFilter}
                          onProviderChange={setWorkspaceProviderFilter}
                        />
                      ) : (
                        <div className="raw-response-panel">
                          <div className="raw-response-head">
                            <p>Open the raw provider text when you want to validate the summary against the source answer.</p>
                            <Button variant="ghost" size="sm" onClick={() => toggleRawResponses()}>
                              {rawResponsesOpen ? "Hide raw responses" : "Show raw responses"}
                            </Button>
                          </div>
                          <AnimatePresence initial={false}>
                            {rawResponsesOpen ? (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="raw-response-list"
                              >
                                {filteredRawResponses.map((payload) => (
                                  <article key={payload.result.provider} className="raw-response-card">
                                    <div className="raw-response-card-head">
                                      <div>
                                        <strong>{providerLabels[payload.result.provider]}</strong>
                                        <span>{payload.result.latency_ms} ms</span>
                                      </div>
                                      <div className="raw-response-card-badges">
                                        <Badge variant={payload.mentions.length > 0 ? "success" : "danger"}>
                                          {payload.mentions.length > 0 ? "Mentioned" : "Not mentioned"}
                                        </Badge>
                                        <Badge variant="neutral">{payload.result.status}</Badge>
                                      </div>
                                    </div>
                                    <pre>{payload.result.response_text}</pre>
                                  </article>
                                ))}
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      )}
                    </Card>
                  </div>
                </motion.div>
              ) : null}
            </>
          ) : (
            <Card surface="glass" padding="lg" className="empty-copilot-state">
              <div className="empty-panel">
                <div className="loading-orb idle" />
                <p>Run a visibility question to see insights, provider disagreement, and recommended next moves.</p>
              </div>
            </Card>
          )}
        </div>

        <aside className="copilot-workspace-side">
          <Card
            surface="glass"
            padding="md"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Run pulse</p>
                  <h3 className="section-title">Current scan at a glance</h3>
                </div>
                <Badge variant={currentResult ? "info" : "neutral"}>{currentResult ? "Live" : "Idle"}</Badge>
              </div>
            )}
          >
            <div className="run-pulse-grid">
              {currentResult ? (
                runPulse.map((item) => (
                  <article key={item.label} className="run-pulse-card">
                    <span className="summary-metric-label">{item.label}</span>
                    <strong>{item.value}</strong>
                    <p>{item.note}</p>
                  </article>
                ))
              ) : (
                <div className="empty-inline-state">Run a scan to see model coverage, strongest provider, and site authority signals here.</div>
              )}
            </div>
          </Card>

          <Card
            surface="glass"
            padding="md"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Recent queries</p>
                  <h3 className="section-title">Query history</h3>
                </div>
                <Badge variant="neutral">{queryHistory.length}</Badge>
              </div>
            )}
          >
            <div className="query-history-list">
              {queryHistory.length > 0 ? (
                queryHistory.map((entry) => (
                  <article key={entry.id} className="query-history-item">
                    <button type="button" className="query-history-open" onClick={() => applyHistoryEntry(entry)}>
                      <strong>{entry.brand}</strong>
                      <p>{entry.query}</p>
                      <span>{formatHistoryTime(entry.createdAt)}</span>
                    </button>
                    <button
                      type="button"
                      className="query-history-remove"
                      onClick={() => removeQueryHistory(entry.id)}
                      aria-label={`Remove ${entry.brand} from query history`}
                    >
                      x
                    </button>
                  </article>
                ))
              ) : (
                <div className="empty-inline-state">Saved query runs will appear here for fast replays.</div>
              )}
            </div>
          </Card>
        </aside>
      </div>

      <div className="copilot-mobile-dock">
        <Button variant="ghost" size="sm" onClick={() => setAdvancedControlsOpen((current) => !current)}>
          {advancedControlsOpen ? "Close filters" : "Filters"}
        </Button>
        <Button variant="gradient" size="sm" onClick={runAnalysis} disabled={analyzeMutation.isPending}>
          {analyzeMutation.isPending ? "Running..." : "Run scan"}
        </Button>
      </div>
    </div>
  );
}
