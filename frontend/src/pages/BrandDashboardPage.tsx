import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { EvidenceTimeline } from "../components/EvidenceTimeline";
import { PageSkeleton } from "../components/PageSkeleton";
import { Badge, Button, Card } from "../components/ui";
import { fetchBrandMetrics, fetchBrands, fetchDashboardSummary } from "../lib/api";
import ReactECharts from "../lib/echarts";
import type { ProviderName } from "../lib/api";
import { sortBrandsByRecent } from "../lib/recentBrands";
import { formatPercent } from "../lib/vemPro";

function priorityVariant(priority: string) {
  if (priority === "high") return "danger";
  if (priority === "medium") return "warning";
  return "success";
}

function plainBrandStory(input: {
  brandName: string;
  visibilityScore: number;
  coverage: number;
  shareOfVoice: number;
  crossModelCoverage: number;
}) {
  const headline = input.visibilityScore >= 75
    ? `${input.brandName} is landing consistently in AI answers`
    : input.visibilityScore >= 45
      ? `${input.brandName} is visible, but the story is uneven`
      : `${input.brandName} is still too easy to miss`;

  const coverage = `${Math.round(input.coverage * 100)}% of recent runs mentioned the brand`;
  const voice = `${Math.round(input.shareOfVoice * 100)}% of the tracked answer space belonged to the brand`;
  const consistency = `${Math.round(input.crossModelCoverage * 100)}% cross-model coverage shows how consistently different AI tools agree`;

  return {
    headline,
    paragraphs: [coverage, voice, consistency],
  };
}

export function BrandDashboardPage() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: fetchBrands });
  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brandId, setBrandId] = useState("");
  const [timelineProvider, setTimelineProvider] = useState<ProviderName | "all">("all");

  useEffect(() => {
    if (!brandId && orderedBrands[0]) {
      setBrandId(orderedBrands[0].id);
    }
  }, [brandId, orderedBrands]);

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["brandMetrics", brandId],
    queryFn: () => fetchBrandMetrics(brandId),
    enabled: Boolean(brandId),
  });
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ["dashboardSummary", brandId],
    queryFn: () => fetchDashboardSummary(brandId),
    enabled: Boolean(brandId),
  });

  const sentimentOption = useMemo(() => {
    if (!metrics) return undefined;
    const breakdown = Object.entries(metrics.sentiment_breakdown).map(([label, value]) => ({
      name: label,
      value,
    }));
    return {
      tooltip: { trigger: "item" as const },
      legend: { bottom: 0, textStyle: { color: "#a9b6c8" } },
      series: [
        {
          type: "pie" as const,
          radius: ["58%", "80%"],
          center: ["50%", "44%"],
          label: { color: "#f3f7fb" },
          data: breakdown,
          color: ["#18c29c", "#f5b942", "#ff6b6b"],
        },
      ],
    };
  }, [metrics]);

  const radarOption = useMemo(() => {
    if (!summary) return undefined;
    const maxCitations = Math.max(...summary.provider_cards.map((item) => item.citation_count), 1);

    return {
      legend: { bottom: 0, textStyle: { color: "#a9b6c8" } },
      radar: {
        indicator: [
          { name: "Mention rate", max: 100 },
          { name: "Visibility", max: 100 },
          { name: "Citations", max: 100 },
          { name: "Consistency", max: 100 },
        ],
        splitArea: { areaStyle: { color: ["rgba(255,255,255,0.02)", "rgba(255,255,255,0.04)"] } },
        axisName: { color: "#a9b6c8" },
      },
      series: [
        {
          type: "radar" as const,
          data: summary.provider_cards.map((item) => ({
            name: item.display_name,
            value: [
              Math.round(item.mention_rate * 100),
              item.average_visibility_score,
              Math.round((item.citation_count / maxCitations) * 100),
              Math.max(0, 100 - item.trust_gap),
            ],
          })),
          areaStyle: { opacity: 0.14 },
        },
      ],
    };
  }, [summary]);

  const shareOfVoiceOption = useMemo(() => {
    if (!metrics) return undefined;
    const share = Math.round(metrics.share_of_voice * 100);
    return {
      grid: { left: 24, right: 24, top: 30, bottom: 16 },
      xAxis: {
        type: "value" as const,
        max: 100,
        axisLabel: { color: "#a9b6c8", formatter: "{value}%" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
      },
      yAxis: {
        type: "category" as const,
        data: [metrics.brand.name],
        axisLabel: { color: "#f3f7fb" },
      },
      series: [
        {
          type: "bar" as const,
          stack: "share",
          data: [share],
          itemStyle: { color: "#18c29c", borderRadius: [999, 0, 0, 999] },
        },
        {
          type: "bar" as const,
          stack: "share",
          data: [100 - share],
          itemStyle: { color: "rgba(255,255,255,0.12)", borderRadius: [0, 999, 999, 0] },
        },
      ],
    };
  }, [metrics]);

  const timelineItems = useMemo(() => {
    if (!metrics) return [];
    const historyDates = new Map(metrics.run_history.map((item) => [item.run_id, item.created_at]));
    return metrics.recent_evidence.map((item, index) => ({
      id: `${item.run_id}-${item.provider}-${index}`,
      provider: item.provider,
      sentimentLabel: item.sentiment_label,
      sentimentScore: item.sentiment_score,
      text: item.sentence_text,
      runId: item.run_id,
      createdAt: historyDates.get(item.run_id),
      tag: item.mention,
    }));
  }, [metrics]);

  if ((metricsLoading || summaryLoading) && !metrics) {
    return <PageSkeleton title="Loading brand copilot" cards={3} />;
  }

  if (!metrics) {
    return null;
  }

  const visibilityScore = summary?.ai_visibility_score ?? Math.round(metrics.coverage * 100);
  const brandStory = plainBrandStory({
    brandName: metrics.brand.name,
    visibilityScore,
    coverage: metrics.coverage,
    shareOfVoice: metrics.share_of_voice,
    crossModelCoverage: metrics.cross_model_coverage,
  });

  return (
    <div className="page-stack">
      <div className="brand-dashboard-stack">
        <Card
          surface="solid"
          padding="lg"
          header={(
            <div className="section-head">
              <div>
                <p className="eyebrow">Brand health</p>
                <h2 className="panel-title">Explainable visibility for {metrics.brand.name}</h2>
              </div>
              <div className="toolbar">
                <select className="field" value={brandId} onChange={(event) => setBrandId(event.target.value)}>
                  {orderedBrands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
                <Button variant="ghost" onClick={() => window.print()}>
                  Export snapshot
                </Button>
              </div>
            </div>
          )}
        >
          <div className="brand-hero-grid">
            <div className="brand-score-card">
              <span className="copilot-label">Visibility score</span>
              <div className="brand-score-value">{visibilityScore}</div>
              <p>{metrics.brand.description || "How reliably the brand appears across recent AI answer checks."}</p>
              <div className="brand-score-badges">
                <Badge variant="success">Coverage {formatPercent(metrics.coverage)}</Badge>
                <Badge variant="neutral">Cross-model {formatPercent(metrics.cross_model_coverage)}</Badge>
              </div>
            </div>

            <div className="brand-kpi-column">
              <div className="brand-kpi-card">
                <span>Coverage</span>
                <strong>{formatPercent(metrics.coverage)}</strong>
                <p>How often the brand appears in recent monitored runs.</p>
              </div>
              <div className="brand-kpi-card">
                <span>Share of voice</span>
                <strong>{formatPercent(metrics.share_of_voice)}</strong>
                <p>The brand's share of tracked answer space versus all mentions.</p>
              </div>
              <div className="brand-kpi-card">
                <span>Average sentiment</span>
                <strong>{metrics.average_sentiment.toFixed(2)}</strong>
                <p>Mean tone across the latest mention windows.</p>
              </div>
            </div>

            <Card
              surface="glass"
              padding="md"
              className="brand-sentiment-card"
              header={(
                <div className="section-head">
                  <div>
                    <p className="eyebrow">Sentiment mix</p>
                    <h3 className="section-title">How the answer tone is distributed</h3>
                  </div>
                </div>
              )}
            >
              {sentimentOption ? <ReactECharts option={sentimentOption} style={{ height: 250 }} /> : null}
            </Card>
          </div>

          <div className="brand-story-panel">
            <span className="copilot-label">Plain-English view</span>
            <h3 className="section-title">{brandStory.headline}</h3>
            <div className="brand-story-copy">
              {brandStory.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>
        </Card>

        <div className="workspace-analysis-grid">
          <Card
            surface="glass"
            padding="lg"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Provider radar</p>
                  <h3 className="section-title">Which AI tools are strongest for this brand</h3>
                </div>
                <Badge variant="neutral">{summary?.provider_cards.length ?? 0} providers</Badge>
              </div>
            )}
          >
            {radarOption ? <ReactECharts option={radarOption} style={{ height: 360 }} /> : null}
          </Card>

          <Card
            surface="glass"
            padding="lg"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Share of voice</p>
                  <h3 className="section-title">How much of the answer space belongs to this brand</h3>
                </div>
                <Badge variant="info">{formatPercent(metrics.share_of_voice)}</Badge>
              </div>
            )}
          >
            {shareOfVoiceOption ? <ReactECharts option={shareOfVoiceOption} style={{ height: 220 }} /> : null}
            <div className="topic-chip-row">
              {metrics.top_topics.slice(0, 5).map((topic) => (
                <Badge key={topic.label} variant="neutral">
                  {topic.label} {Math.round(topic.relevance * 100)}%
                </Badge>
              ))}
            </div>
          </Card>
        </div>

        <div className="workspace-detail-grid">
          <Card
            surface="solid"
            padding="lg"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Recommended actions</p>
                  <h3 className="section-title">Priority-sorted next steps</h3>
                </div>
              </div>
            )}
          >
            <div className="priority-recommendation-list">
              {metrics.recommendations.map((recommendation, recommendationIndex) => (
                <article key={`${recommendation.title}-${recommendationIndex}`} className="priority-recommendation-card">
                  <div className="priority-recommendation-head">
                    <strong>{recommendation.title}</strong>
                    <Badge variant={priorityVariant(recommendation.priority)}>
                      {recommendation.priority}
                    </Badge>
                  </div>
                  <p>{recommendation.rationale}</p>
                  <div className="recommendation-list">
                    {recommendation.suggested_actions.map((action, index) => (
                      <div key={`${action}-${index}`} className="recommendation-row">
                        <span className="recommendation-index">{index + 1}</span>
                        <span>{action}</span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </Card>

          <EvidenceTimeline
            title="Recent evidence preview"
            items={timelineItems}
            activeProvider={timelineProvider}
            onProviderChange={setTimelineProvider}
          />
        </div>
      </div>
    </div>
  );
}
