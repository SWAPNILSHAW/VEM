import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import ReactECharts from "../lib/echarts";
import { PageSkeleton } from "../components/PageSkeleton";
import { fetchBrands, fetchDashboardSummary } from "../lib/api";
import { sortBrandsByRecent } from "../lib/recentBrands";
import { formatPercent, humanizeAuthorityBucket, providerTone, sentimentTone, simpleVisibilityMessage, toneClass } from "../lib/vemPro";

function plainLanguageStatus(score: number) {
  if (score >= 75) return "Your brand is showing up clearly in AI answers.";
  if (score >= 45) return "Your brand is visible, but the coverage is uneven.";
  return "Your brand is easy to miss in AI answers right now.";
}

export function DashboardPage() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: fetchBrands });
  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brandId, setBrandId] = useState("");
  const [days, setDays] = useState(30);

  useEffect(() => {
    if (!brandId && orderedBrands[0]) {
      setBrandId(orderedBrands[0].id);
    }
  }, [brandId, orderedBrands]);

  const { data: summary, isLoading } = useQuery({
    queryKey: ["dashboardSummary", brandId, days],
    queryFn: () => fetchDashboardSummary(brandId, days),
    enabled: Boolean(brandId),
  });

  const trendOption = useMemo(() => {
    const points = summary?.trend ?? [];
    return {
      grid: { left: 12, right: 16, top: 16, bottom: 24, containLabel: true },
      tooltip: { trigger: "axis" as const },
      xAxis: {
        type: "category" as const,
        data: points.map((item) => item.label),
        axisLabel: { color: "#94a3b8" },
        axisLine: { lineStyle: { color: "rgba(148, 163, 184, 0.2)" } },
      },
      yAxis: {
        type: "value" as const,
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.18)" } },
        axisLabel: { color: "#94a3b8" },
      },
      series: [
        {
          type: "line" as const,
          smooth: true,
          data: points.map((item) => item.visibility_score),
          symbolSize: 8,
          lineStyle: { width: 3, color: "#37C8FF" },
          itemStyle: { color: "#37C8FF" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(55, 200, 255, 0.34)" },
                { offset: 1, color: "rgba(55, 200, 255, 0.03)" },
              ],
            },
          },
        },
      ],
    };
  }, [summary]);

  const geoOption = useMemo(() => {
    const points = summary?.geo_metrics ?? [];
    return {
      grid: { left: 10, right: 10, top: 10, bottom: 10 },
      xAxis: { min: -130, max: 110, show: false, type: "value" as const },
      yAxis: { min: -10, max: 60, show: false, type: "value" as const },
      tooltip: {
        trigger: "item" as const,
        formatter: (params: { data: [number, number, number, string, string] }) => {
          const [, , score, city, region] = params.data;
          return `${city}, ${region}<br/>Visibility: ${score}`;
        },
      },
      series: [
        {
          type: "scatter" as const,
          data: points.map((item) => [item.longitude, item.latitude, item.visibility_score, item.city, item.region]),
          symbolSize: (value: number[]) => Math.max(14, value[2] / 3.2),
          label: {
            show: true,
            formatter: (params: { data: [number, number, number, string] }) => params.data[3],
            position: "top" as const,
            color: "#94a3b8",
            fontSize: 11,
          },
          itemStyle: {
            color: {
              type: "radial",
              x: 0.5,
              y: 0.5,
              r: 0.8,
              colorStops: [
                { offset: 0, color: "#37C8FF" },
                { offset: 1, color: "#18C29C" },
              ],
            },
            shadowBlur: 24,
            shadowColor: "rgba(55, 200, 255, 0.28)",
          },
        },
      ],
      graphic: [
        {
          type: "text",
          left: "center",
          top: "45%",
          style: {
            text: "Global GEO Surface",
            fill: "var(--text-tertiary)",
            font: "600 12px Inter",
          },
        },
      ],
    };
  }, [summary]);

  const overviewNarrative = useMemo(() => {
    if (!summary) return null;
    const strongestProvider = [...summary.provider_cards].sort((left, right) => right.mention_rate - left.mention_rate)[0];
    const weakestProvider = [...summary.provider_cards].sort((left, right) => left.mention_rate - right.mention_rate)[0];
    const topMarket = summary.geo_metrics[0];

    return {
      headline: plainLanguageStatus(summary.ai_visibility_score),
      body: simpleVisibilityMessage(summary.ai_visibility_score, summary.provider_trust_gap),
      highlights: [
        {
          label: "Strongest AI model",
          value: strongestProvider ? strongestProvider.display_name : "--",
          note: strongestProvider ? `${Math.round(strongestProvider.mention_rate * 100)}% mention rate` : "No provider data yet",
        },
        {
          label: "Biggest gap",
          value: weakestProvider ? weakestProvider.display_name : "--",
          note: weakestProvider ? `${Math.round(weakestProvider.mention_rate * 100)}% mention rate` : "No provider data yet",
        },
        {
          label: "Best market",
          value: topMarket ? topMarket.city : "--",
          note: topMarket ? `${formatPercent(topMarket.geo_share_of_answer)} local share of answer` : "No market data yet",
        },
      ],
    };
  }, [summary]);

  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Simple Overview</p>
            <h2 className="panel-title">See how visible the brand is, where it performs best, and what to improve next</h2>
          </div>
          <div className="toolbar">
            <select className="field" value={brandId} onChange={(event) => setBrandId(event.target.value)}>
              {orderedBrands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
            <select className="field" value={days} onChange={(event) => setDays(Number(event.target.value))}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
        </div>

        {isLoading || !summary ? (
          <PageSkeleton title="Building overview workspace" cards={3} />
        ) : (
          <>
            <div className="hero-strip">
              {summary.kpis.map((kpi) => (
                <div key={kpi.label} className="metric-card">
                  <p className="metric-label">{kpi.label}</p>
                  <div className={`metric-value ${toneClass(kpi.tone)}`}>
                    {kpi.value}
                  </div>
                  <p className="metric-subtitle">{kpi.subtitle}</p>
                  <span className={`metric-delta ${toneClass(kpi.tone)}`}>
                    {kpi.delta >= 0 ? "+" : ""}
                    {kpi.delta}
                  </span>
                </div>
              ))}
            </div>

            <section className="panel surface-subtle">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Overview Answer</p>
                  <h3 className="section-title">{overviewNarrative?.headline}</h3>
                </div>
              </div>
              <p className="panel-copy">
                {overviewNarrative?.body} The brand is currently averaging{" "}
                <strong>{formatPercent(summary.geo_share_of_answer)}</strong> local share across the tracked cities, and the AI tools agree at different levels depending on the provider.
              </p>
              <div className="overview-story-grid">
                {overviewNarrative?.highlights.map((item) => (
                  <article key={item.label} className="overview-story-card">
                    <span className="summary-metric-label">{item.label}</span>
                    <strong>{item.value}</strong>
                    <p>{item.note}</p>
                  </article>
                ))}
              </div>
            </section>

            <div className="dashboard-grid dashboard-grid-primary">
              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Where The Brand Appears</p>
                    <h3 className="section-title">Each AI tool at a glance</h3>
                  </div>
                </div>
                <div className="provider-card-list">
                  {summary.provider_cards.map((card) => (
                    <article key={card.provider} className="provider-card">
                      <div className="provider-card-head">
                        <span className={`pill ${providerTone[card.provider]}`}>{card.display_name}</span>
                        <span className={`pill ${card.mention_rate >= 0.66 ? "tone-positive" : card.mention_rate >= 0.33 ? "tone-warning" : "tone-critical"}`}>
                          {card.mention_rate >= 0.66 ? "Strong" : card.mention_rate >= 0.33 ? "Mixed" : "Low"}
                        </span>
                      </div>
                      <div className="provider-main-metric">{Math.round(card.mention_rate * 100)}%</div>
                      <p className="provider-caption">how often this AI tool mentions the brand</p>
                      <div className="provider-mini-grid">
                        <div>
                          <span>Visibility</span>
                          <strong>{card.average_visibility_score}</strong>
                        </div>
                        <div>
                          <span>Citations</span>
                          <strong>{card.citation_count}</strong>
                        </div>
                        <div>
                          <span>Agreement gap</span>
                          <strong>{card.trust_gap}</strong>
                        </div>
                        <div>
                          <span>Status</span>
                          <strong>{card.status}</strong>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="panel panel-map">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Best Locations</p>
                    <h3 className="section-title">Regional visibility map</h3>
                  </div>
                  <span className="panel-badge">{formatPercent(summary.geo_share_of_answer)}</span>
                </div>
                <ReactECharts option={geoOption} style={{ height: 340 }} />
                <div className="geo-metric-list">
                  {summary.geo_metrics.slice(0, 4).map((item) => (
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
              </section>
            </div>

            <div className="dashboard-grid dashboard-grid-secondary">
              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Recent Trend</p>
                    <h3 className="section-title">How the score is moving</h3>
                  </div>
                  <span className="panel-badge">{summary.ai_visibility_score}</span>
                </div>
                <ReactECharts option={trendOption} style={{ height: 280 }} />
              </section>

              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Source Quality</p>
                    <h3 className="section-title">Where the answers get information</h3>
                  </div>
                </div>
                <div className="authority-stack">
                  {Object.entries(summary.citation_authority_mix).map(([bucket, count]) => (
                    <div key={bucket} className="authority-row">
                      <div>
                        <strong>{humanizeAuthorityBucket(bucket)}</strong>
                        <span>source count</span>
                      </div>
                      <div>
                        <strong>{count}</strong>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="opportunity-list">
                  {summary.top_opportunities.map((item, index) => (
                    <div key={`${item}-${index}`} className="opportunity-item">
                      {item}
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="dashboard-grid dashboard-grid-secondary">
              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Latest Evidence</p>
                    <h3 className="section-title">Real answer examples</h3>
                  </div>
                </div>
                <div className="evidence-list">
                  {summary.evidence.map((item) => (
                    <article key={`${item.run_id}-${item.provider}-${item.mention}`} className="evidence-item">
                      <div className="evidence-head">
                        <span className={`pill ${providerTone[item.provider]}`}>{item.provider}</span>
                        <span className={`pill ${sentimentTone(item.sentiment_score)}`}>{item.sentiment_label}</span>
                      </div>
                      <p>{item.sentence_text}</p>
                      <div className="evidence-foot">
                        <span>{item.mention}</span>
                        <span>{item.run_id.slice(0, 8)}</span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Next Steps</p>
                    <h3 className="section-title">Recommended actions</h3>
                  </div>
                </div>
                <div className="recommendation-list">
                  {summary.recommendations.map((item) => (
                    <article key={`${item.brand_id}-${item.title}`} className="recommendation-item">
                      <div className="recommendation-head">
                        <strong>{item.title}</strong>
                        <span className={`pill ${item.priority === "high" ? "tone-critical" : item.priority === "medium" ? "tone-warning" : "tone-positive"}`}>
                          {item.priority}
                        </span>
                      </div>
                      <p>{item.rationale}</p>
                      <ul className="inline-list">
                        {item.suggested_actions.map((action, index) => (
                          <li key={`${action}-${index}`}>{action}</li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
