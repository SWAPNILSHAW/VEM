import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageSkeleton } from "../components/PageSkeleton";
import { fetchBrands, fetchCompetitorAnalysis } from "../lib/api";
import ReactECharts from "../lib/echarts";
import { sortBrandsByRecent } from "../lib/recentBrands";
import { formatPercent, sentimentTone } from "../lib/vemPro";

function buildCompetitorNarrative(data: NonNullable<Awaited<ReturnType<typeof fetchCompetitorAnalysis>>>) {
  const leader = data.items[0];
  const primary = data.items.find((item) => item.brand_id === data.primary_brand.id);
  const strongestRival = data.items.find((item) => item.brand_id !== data.primary_brand.id);

  const headline = primary && leader && primary.brand_id === leader.brand_id
    ? `${data.primary_brand.name} is currently leading the tracked market`
    : `${data.primary_brand.name} is facing stronger competitor visibility right now`;

  const body = primary
    ? `${data.primary_brand.name} currently ranks #${primary.rank}. ${strongestRival ? `${strongestRival.brand_name} is the clearest competitor to watch with ${formatPercent(strongestRival.share_of_answer)} of tracked answer space.` : ""}`
    : `Use this view to see how ${data.primary_brand.name} compares against the strongest competing brands.`;

  return {
    headline,
    body,
    highlights: [
      {
        label: "Current rank",
        value: primary ? `#${primary.rank}` : "--",
        note: primary ? `${primary.visibility_score} visibility score` : "Primary brand not found in leaderboard",
      },
      {
        label: "Top competitor",
        value: strongestRival?.brand_name ?? "--",
        note: strongestRival ? `${formatPercent(strongestRival.share_of_answer)} share of answer` : "No competitor data yet",
      },
      {
        label: "Category leader",
        value: leader?.brand_name ?? "--",
        note: leader ? `${leader.visibility_score} visibility score` : "No leaderboard data yet",
      },
    ],
  };
}

export function CompetitorsPage() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: fetchBrands });
  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brandId, setBrandId] = useState("");

  useEffect(() => {
    if (!brandId && orderedBrands[0]) {
      setBrandId(orderedBrands[0].id);
    }
  }, [brandId, orderedBrands]);

  const { data, isLoading } = useQuery({
    queryKey: ["competitorAnalysis", brandId],
    queryFn: () => fetchCompetitorAnalysis(brandId),
    enabled: Boolean(brandId),
  });

  const radarOption = useMemo(() => {
    const items = data?.items ?? [];
    const selected = items.slice(0, 3);
    return {
      tooltip: {},
      legend: {
        bottom: 0,
        textStyle: { color: "#94a3b8" },
      },
      radar: {
        indicator: [
          { name: "Visibility", max: 100 },
          { name: "Coverage", max: 100 },
          { name: "Share", max: 100 },
          { name: "Sentiment", max: 100 },
          { name: "Cross-model", max: 100 },
        ],
        axisName: { color: "#94a3b8" },
        splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.18)" } },
        splitArea: { areaStyle: { color: ["transparent"] } },
      },
      series: [
        {
          type: "radar" as const,
          data: selected.map((item) => ({
            name: item.brand_name,
            value: [
              item.visibility_score,
              item.coverage * 100,
              item.share_of_answer * 100,
              ((item.average_sentiment + 1) / 2) * 100,
              item.cross_model_coverage * 100,
            ],
          })),
        },
      ],
    };
  }, [data]);

  const competitorNarrative = useMemo(
    () => (data ? buildCompetitorNarrative(data) : null),
    [data],
  );

  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Competition</p>
            <h2 className="panel-title">Compare this brand with competitors in a way that is quick to read</h2>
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

        {isLoading || !data ? (
          <PageSkeleton title="Loading competitor intelligence" cards={2} />
        ) : (
          <>
            <section className="panel surface-subtle">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Competition Answer</p>
                  <h3 className="section-title">{competitorNarrative?.headline}</h3>
                </div>
              </div>
              <p className="panel-copy">{competitorNarrative?.body}</p>
              <div className="overview-story-grid">
                {competitorNarrative?.highlights.map((item) => (
                  <article key={item.label} className="overview-story-card">
                    <span className="summary-metric-label">{item.label}</span>
                    <strong>{item.value}</strong>
                    <p>{item.note}</p>
                  </article>
                ))}
              </div>
            </section>

            <div className="dashboard-grid dashboard-grid-secondary">
              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Quick Comparison</p>
                    <h3 className="section-title">How the strongest brands compare</h3>
                  </div>
                </div>
                <ReactECharts option={radarOption} style={{ height: 320 }} />
              </section>

              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Leaderboard</p>
                    <h3 className="section-title">Who is strongest right now</h3>
                  </div>
                </div>
                <div className="leaderboard-list">
                  {data.items.map((item) => (
                    <article key={item.brand_id} className="leaderboard-item">
                      <div>
                        <strong>#{item.rank} {item.brand_name}</strong>
                        <span>{formatPercent(item.share_of_answer)} share of answer</span>
                      </div>
                      <div>
                        <strong>{item.visibility_score}</strong>
                        <span>{item.gap_vs_primary >= 0 ? "+" : ""}{item.gap_vs_primary} vs main brand</span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>

            <section className="panel">
              <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Detailed Table</p>
                    <h3 className="section-title">Simple brand versus competitor table</h3>
                  </div>
                </div>
              <div className="table-wrap">
                <table className="data-table data-table-stack">
                  <thead>
                    <tr>
                      <th>Brand</th>
                      <th>Rank</th>
                      <th>Visibility</th>
                      <th>Coverage</th>
                      <th>Share of AI Answers</th>
                      <th>Sentiment</th>
                      <th>Cross-model</th>
                      <th>AI Disagreement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.brand_id}>
                        <td data-label="Brand">{item.brand_name}</td>
                        <td data-label="Rank">{item.rank}</td>
                        <td data-label="Visibility">{item.visibility_score}</td>
                        <td data-label="Coverage">{formatPercent(item.coverage)}</td>
                        <td data-label="Share of AI Answers">{formatPercent(item.share_of_answer)}</td>
                        <td data-label="Sentiment" className={sentimentTone(item.average_sentiment)}>{item.average_sentiment.toFixed(2)}</td>
                        <td data-label="Cross-model">{formatPercent(item.cross_model_coverage)}</td>
                        <td data-label="AI Disagreement">{item.model_disagreement_index}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </section>
    </div>
  );
}
