import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageSkeleton } from "../components/PageSkeleton";
import { fetchBrands, fetchCitationAnalytics } from "../lib/api";
import ReactECharts from "../lib/echarts";
import { sortBrandsByRecent } from "../lib/recentBrands";
import { humanizeAuthorityBucket, humanizeSourceType } from "../lib/vemPro";

function buildCitationNarrative(analytics: NonNullable<Awaited<ReturnType<typeof fetchCitationAnalytics>>>) {
  const topDomain = analytics.top_domains[0];
  const strongestSourceType = Object.entries(analytics.source_mix).sort((left, right) => right[1] - left[1])[0];
  const firstPartyCount = analytics.source_mix.first_party ?? 0;
  const highAuthorityCount = analytics.authority_mix.high ?? 0;

  const headline = firstPartyCount > 0
    ? "AI answers already have some first-party source support"
    : "AI answers are still relying mostly on outside websites";

  const body = topDomain
    ? `${topDomain.domain} is the most common cited source right now. ${firstPartyCount > 0 ? "That gives the brand some direct authority in AI answers." : "That means the brand story is still being shaped mostly by third-party sources."}`
    : "There is not enough citation data yet to explain which sources shape the current AI answers.";

  return {
    headline,
    body,
    highlights: [
      {
        label: "Top cited domain",
        value: topDomain?.domain ?? "--",
        note: topDomain ? `${topDomain.count} citations in the current window` : "No citation data yet",
      },
      {
        label: "Main source type",
        value: strongestSourceType ? humanizeSourceType(strongestSourceType[0]) : "--",
        note: strongestSourceType ? `${strongestSourceType[1]} source references` : "No source mix data yet",
      },
      {
        label: "High-trust sources",
        value: String(highAuthorityCount),
        note: highAuthorityCount > 0 ? "Higher-trust domains are already part of the answer mix" : "High-trust domains are currently missing",
      },
    ],
  };
}

export function CitationsPage() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: fetchBrands });
  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brandId, setBrandId] = useState("");

  useEffect(() => {
    if (!brandId && orderedBrands[0]) {
      setBrandId(orderedBrands[0].id);
    }
  }, [brandId, orderedBrands]);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ["citationAnalytics", brandId],
    queryFn: () => fetchCitationAnalytics(brandId),
    enabled: Boolean(brandId),
  });

  const authorityOption = useMemo(() => ({
    tooltip: { trigger: "item" as const },
    series: [
      {
        type: "pie" as const,
        radius: ["55%", "80%"],
        label: { show: false },
        itemStyle: { borderRadius: 10, borderColor: "#0b1220", borderWidth: 3 },
        data: Object.entries(analytics?.authority_mix ?? {}).map(([name, value]) => ({
          name,
          value,
          itemStyle: {
            color:
              name === "high" ? "#37C8FF" : name === "medium" ? "#18C29C" : "#F5B942",
          },
        })),
      },
    ],
  }), [analytics]);

  const sourceOption = useMemo(() => ({
    grid: { left: 12, right: 12, top: 12, bottom: 24, containLabel: true },
    xAxis: { type: "category" as const, data: Object.keys(analytics?.source_mix ?? {}), axisLabel: { color: "#94a3b8" } },
    yAxis: { type: "value" as const, axisLabel: { color: "#94a3b8" }, splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.18)" } } },
    series: [
      {
        type: "bar" as const,
        data: Object.values(analytics?.source_mix ?? {}),
        itemStyle: { color: "#37C8FF", borderRadius: [10, 10, 0, 0] },
      },
    ],
  }), [analytics]);

  const citationNarrative = useMemo(
    () => (analytics ? buildCitationNarrative(analytics) : null),
    [analytics],
  );

  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Sources</p>
            <h2 className="panel-title">See which websites AI answers rely on when they talk about this brand</h2>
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

        {isLoading || !analytics ? (
          <PageSkeleton title="Loading citation intelligence" cards={2} />
        ) : (
          <>
            <section className="panel surface-subtle">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Citation Answer</p>
                  <h3 className="section-title">{citationNarrative?.headline}</h3>
                </div>
              </div>
              <p className="panel-copy">{citationNarrative?.body}</p>
              <div className="overview-story-grid">
                {citationNarrative?.highlights.map((item) => (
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
                    <p className="eyebrow">Source Quality</p>
                    <h3 className="section-title">How trusted the source mix looks</h3>
                  </div>
                </div>
                <ReactECharts option={authorityOption} style={{ height: 280 }} />
              </section>

              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Source Mix</p>
                    <h3 className="section-title">Where AI answers are getting information</h3>
                  </div>
                </div>
                <ReactECharts option={sourceOption} style={{ height: 280 }} />
              </section>
            </div>

            <div className="dashboard-grid dashboard-grid-secondary">
              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">Top Sources</p>
                    <h3 className="section-title">Most common websites</h3>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="data-table data-table-stack">
                    <thead>
                      <tr>
                        <th>Domain</th>
                        <th>Count</th>
                        <th>Authority</th>
                        <th>Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.top_domains.map((item) => (
                        <tr key={item.domain}>
                          <td data-label="Domain">{item.domain}</td>
                          <td data-label="Count">{item.count}</td>
                          <td data-label="Authority">{humanizeAuthorityBucket(item.authority_bucket)}</td>
                          <td data-label="Type">{humanizeSourceType(item.source_type)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel">
                <div className="panel-head compact">
                  <div>
                    <p className="eyebrow">What To Improve</p>
                    <h3 className="section-title">Source-related next steps</h3>
                  </div>
                </div>
                <div className="recommendation-list">
                  {analytics.top_recommendations.map((item, index) => (
                    <article key={`${item.title}-${index}`} className="recommendation-item">
                      <div className="recommendation-head">
                        <strong>{item.title}</strong>
                        <span className={`pill ${item.priority === "high" ? "tone-critical" : item.priority === "medium" ? "tone-warning" : "tone-positive"}`}>
                          {item.priority}
                        </span>
                      </div>
                      <p>{item.rationale}</p>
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
