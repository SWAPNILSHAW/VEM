import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageSkeleton } from "../components/PageSkeleton";
import { Badge, Card } from "../components/ui";
import { fetchBrands, fetchDashboardSummary, fetchGeoMetrics } from "../lib/api";
import ReactECharts from "../lib/echarts";
import { sortBrandsByRecent } from "../lib/recentBrands";
import { formatPercent } from "../lib/vemPro";

function priorityVariant(priority: string): "danger" | "warning" | "success" {
  if (priority === "high") return "danger";
  if (priority === "medium") return "warning";
  return "success";
}

function buildGeoNarrative(
  geoMetrics: Awaited<ReturnType<typeof fetchGeoMetrics>>,
  summary: Awaited<ReturnType<typeof fetchDashboardSummary>> | undefined,
) {
  const strongestMarket = geoMetrics[0];
  const weakestMarket = [...geoMetrics].sort((left, right) => left.visibility_score - right.visibility_score)[0];
  const widestGap = [...geoMetrics].sort((left, right) => right.provider_gap - left.provider_gap)[0];

  const headline = strongestMarket
    ? `${strongestMarket.city} is currently the clearest GEO opportunity`
    : "GEO signals are not ready yet";

  const body = strongestMarket
    ? `${strongestMarket.city} currently leads with a ${formatPercent(strongestMarket.geo_share_of_answer)} share of answer. ${widestGap ? `${widestGap.city} shows the largest provider disagreement, so that market needs closer review.` : ""}`
    : "Run more location-aware scans to understand where the brand is strongest and where AI tools disagree most.";

  return {
    headline,
    body,
    highlights: [
      {
        label: "Best market",
        value: strongestMarket?.city ?? "--",
        note: strongestMarket ? `${strongestMarket.visibility_score} visibility score` : "No market data yet",
      },
      {
        label: "Weakest market",
        value: weakestMarket?.city ?? "--",
        note: weakestMarket ? `${weakestMarket.visibility_score} visibility score` : "No market data yet",
      },
      {
        label: "Largest AI disagreement",
        value: widestGap?.city ?? "--",
        note: widestGap ? `${widestGap.provider_gap} provider gap` : "No provider gap data yet",
      },
      {
        label: "Average GEO share",
        value: summary ? formatPercent(summary.geo_share_of_answer) : "--",
        note: "Average local share across the tracked markets",
      },
    ],
  };
}

export function GeoInsightsPage() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: fetchBrands });
  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brandId, setBrandId] = useState("");

  useEffect(() => {
    if (!brandId && orderedBrands[0]) {
      setBrandId(orderedBrands[0].id);
    }
  }, [brandId, orderedBrands]);

  const { data: geoMetrics = [], isLoading: geoLoading } = useQuery({
    queryKey: ["geoMetrics", brandId],
    queryFn: () => fetchGeoMetrics(brandId),
    enabled: Boolean(brandId),
  });
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ["dashboardSummary", brandId],
    queryFn: () => fetchDashboardSummary(brandId),
    enabled: Boolean(brandId),
  });

  const mapOption = useMemo(() => ({
    grid: { left: 12, right: 12, top: 12, bottom: 12 },
    xAxis: { type: "value" as const, show: false, min: -130, max: 110 },
    yAxis: { type: "value" as const, show: false, min: -10, max: 60 },
    tooltip: {
      trigger: "item" as const,
      formatter: (params: { data: [number, number, number, string, string, number] }) =>
        `${params.data[3]}, ${params.data[4]}<br/>Visibility: ${params.data[2]}<br/>Share: ${params.data[5]}%`,
    },
    series: [
      {
        type: "scatter" as const,
        data: geoMetrics.map((item) => [
          item.longitude,
          item.latitude,
          item.visibility_score,
          item.city,
          item.region,
          Math.round(item.geo_share_of_answer * 100),
        ]),
        symbolSize: (value: number[]) => Math.max(12, value[2] / 3),
        label: {
          show: true,
          formatter: (params: { data: [number, number, number, string] }) => params.data[3],
          position: "top" as const,
          color: "#a9b6c8",
          fontSize: 11,
        },
        itemStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 1,
            y2: 1,
            colorStops: [
              { offset: 0, color: "#37c8ff" },
              { offset: 1, color: "#18c29c" },
            ],
          },
          shadowBlur: 18,
          shadowColor: "rgba(55, 200, 255, 0.3)",
        },
      },
    ],
  }), [geoMetrics]);

  const marketOption = useMemo(() => ({
    grid: { left: 12, right: 16, top: 20, bottom: 28, containLabel: true },
    xAxis: {
      type: "value" as const,
      max: 100,
      axisLabel: { color: "#a9b6c8" },
      splitLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
    },
    yAxis: {
      type: "category" as const,
      data: geoMetrics.slice(0, 6).map((item) => item.city),
      axisLabel: { color: "#f3f7fb" },
    },
    series: [
      {
        type: "bar" as const,
        data: geoMetrics.slice(0, 6).map((item) => item.visibility_score),
        itemStyle: { color: "#18c29c", borderRadius: 999 },
      },
    ],
  }), [geoMetrics]);

  const effortImpactOption = useMemo(() => {
    const items = (summary?.recommendations ?? []).map((item, index) => {
      const impact = item.priority === "high" ? 88 : item.priority === "medium" ? 63 : 42;
      const effort = Math.min(85, 26 + item.suggested_actions.length * 12 + index * 4);
      return {
        value: [effort, impact, item.priority],
        name: item.title,
      };
    });

    return {
      grid: { left: 40, right: 20, top: 24, bottom: 32 },
      tooltip: {
        trigger: "item" as const,
        formatter: (params: { data: { name: string; value: [number, number, string] } }) =>
          `${params.data.name}<br/>Estimated effort: ${params.data.value[0]}<br/>Estimated impact: ${params.data.value[1]}`,
      },
      xAxis: {
        type: "value" as const,
        name: "Effort",
        min: 0,
        max: 100,
        axisLabel: { color: "#a9b6c8" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        nameTextStyle: { color: "#a9b6c8" },
      },
      yAxis: {
        type: "value" as const,
        name: "Impact",
        min: 0,
        max: 100,
        axisLabel: { color: "#a9b6c8" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        nameTextStyle: { color: "#a9b6c8" },
      },
      series: [
        {
          type: "scatter" as const,
          data: items,
          symbolSize: 18,
          label: {
            show: true,
            formatter: "{b}",
            color: "#f3f7fb",
            position: "top" as const,
          },
          itemStyle: {
            color: (params: { data: { value: [number, number, string] } }) => {
              const priority = params.data.value[2];
              if (priority === "high") return "#ff6b6b";
              if (priority === "medium") return "#f5b942";
              return "#18c29c";
            },
          },
        },
      ],
    };
  }, [summary?.recommendations]);

  const geoNarrative = useMemo(
    () => buildGeoNarrative(geoMetrics, summary),
    [geoMetrics, summary],
  );

  if ((geoLoading || summaryLoading) && geoMetrics.length === 0) {
    return <PageSkeleton title="Loading GEO insights" cards={3} />;
  }

  return (
    <div className="page-stack">
      <div className="brand-dashboard-stack">
        <Card
          surface="solid"
          padding="lg"
          header={(
            <div className="section-head">
              <div>
                <p className="eyebrow">GEO insights</p>
                <h2 className="panel-title">Market-level AI visibility moves</h2>
              </div>
              <div className="toolbar">
                <select className="field" value={brandId} onChange={(event) => setBrandId(event.target.value)}>
                  {orderedBrands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        >
          <div className="hero-strip compact-strip">
            <div className="metric-card">
              <p className="metric-label">Geo share of answer</p>
              <div className="metric-value tone-positive">{summary ? formatPercent(summary.geo_share_of_answer) : "--"}</div>
              <p className="metric-subtitle">Average local answer share across the strongest markets.</p>
            </div>
            <div className="metric-card">
              <p className="metric-label">Provider gap</p>
              <div className="metric-value tone-warning">{summary?.provider_trust_gap ?? "--"}</div>
              <p className="metric-subtitle">Higher values mean local AI providers disagree more often.</p>
            </div>
            <div className="metric-card">
              <p className="metric-label">Strongest location tone</p>
              <div className="metric-value tone-neutral">
                {geoMetrics[0]?.sentiment_score?.toFixed(2) ?? "--"}
              </div>
              <p className="metric-subtitle">Average sentiment in the best-performing visible market.</p>
            </div>
          </div>

          <div className="brand-story-panel">
            <span className="copilot-label">Plain-English view</span>
            <h3 className="section-title">{geoNarrative.headline}</h3>
            <div className="brand-story-copy">
              <p>{geoNarrative.body}</p>
            </div>
            <div className="overview-story-grid">
              {geoNarrative.highlights.map((item) => (
                <article key={item.label} className="overview-story-card">
                  <span className="summary-metric-label">{item.label}</span>
                  <strong>{item.value}</strong>
                  <p>{item.note}</p>
                </article>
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
                  <p className="eyebrow">Geo surface</p>
                  <h3 className="section-title">Where the brand is strongest right now</h3>
                </div>
                <Badge variant="info">{geoMetrics.length} markets</Badge>
              </div>
            )}
          >
            <ReactECharts option={mapOption} style={{ height: 360 }} />
          </Card>

          <Card
            surface="glass"
            padding="lg"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Top locations</p>
                  <h3 className="section-title">Markets with the clearest AI visibility</h3>
                </div>
              </div>
            )}
          >
            <ReactECharts option={marketOption} style={{ height: 300 }} />
            <div className="geo-metric-list">
              {geoMetrics.slice(0, 5).map((item) => (
                <div key={item.location_id} className="geo-metric-row">
                  <div>
                    <strong>{item.city}</strong>
                    <span>
                      {item.region}, {item.country}
                    </span>
                  </div>
                  <div>
                    <strong>{item.visibility_score}</strong>
                    <span>{formatPercent(item.geo_share_of_answer)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="workspace-detail-grid">
          <Card
            surface="glass"
            padding="lg"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Effort vs impact</p>
                  <h3 className="section-title">Which GEO moves look most worthwhile</h3>
                </div>
                <Badge variant="neutral">Estimated from priority + action depth</Badge>
              </div>
            )}
          >
            <ReactECharts option={effortImpactOption} style={{ height: 320 }} />
          </Card>

          <Card
            surface="solid"
            padding="lg"
            header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Action checklist</p>
                  <h3 className="section-title">GEO execution plan</h3>
                </div>
              </div>
            )}
          >
            <div className="priority-recommendation-list">
              {(summary?.recommendations ?? []).map((recommendation, recommendationIndex) => (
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
                      <div key={`${recommendation.title}-${index}`} className="recommendation-row">
                        <span className="recommendation-index">{index + 1}</span>
                        <span>{action}</span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </Card>
        </div>

        <Card
          surface="glass"
          padding="lg"
          header={(
              <div className="section-head">
                <div>
                  <p className="eyebrow">Market detail</p>
                  <h3 className="section-title">Location-by-location detail</h3>
                </div>
              </div>
            )}
        >
          <div className="table-wrap">
            <table className="data-table data-table-stack">
              <thead>
                <tr>
                  <th>Location</th>
                  <th>Visibility</th>
                  <th>Geo Share</th>
                  <th>Citation Score</th>
                  <th>Sentiment</th>
                  <th>Provider Gap</th>
                  <th>Trend</th>
                </tr>
              </thead>
              <tbody>
                {geoMetrics.map((item) => (
                  <tr key={item.location_id}>
                    <td data-label="Location">
                      <strong>{item.city}</strong>
                      <div className="table-subtext">
                        {item.region}, {item.country}
                      </div>
                    </td>
                    <td data-label="Visibility">{item.visibility_score}</td>
                    <td data-label="Geo Share">{formatPercent(item.geo_share_of_answer)}</td>
                    <td data-label="Citation Score">{item.citation_score}</td>
                    <td data-label="Sentiment">{item.sentiment_score.toFixed(2)}</td>
                    <td data-label="Provider Gap">{item.provider_gap}</td>
                    <td data-label="Trend">{item.trend}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
