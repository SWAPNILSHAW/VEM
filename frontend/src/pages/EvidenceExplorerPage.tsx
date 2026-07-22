import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageSkeleton } from "../components/PageSkeleton";
import { fetchBrands, searchEvidence } from "../lib/api";
import { sortBrandsByRecent } from "../lib/recentBrands";
import { providerLabels, providerTone, sentimentTone } from "../lib/vemPro";

function evidenceSummary(total: number, query: string, provider: string, sentiment: string) {
  const queryPart = query ? `matching "${query}"` : "across all recent evidence";
  const providerPart = provider === "all" ? "all AI tools" : providerLabels[provider as keyof typeof providerLabels];
  const sentimentPart = sentiment === "all" ? "every tone" : `${sentiment} tone only`;

  return `Showing ${total} evidence snippets ${queryPart}, filtered to ${providerPart} and ${sentimentPart}.`;
}

export function EvidenceExplorerPage() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: fetchBrands });
  const orderedBrands = useMemo(() => sortBrandsByRecent(brands), [brands]);
  const [brandId, setBrandId] = useState("");
  const [query, setQuery] = useState("");
  const [provider, setProvider] = useState("all");
  const [sentiment, setSentiment] = useState("all");
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    if (!brandId && orderedBrands[0]) {
      setBrandId(orderedBrands[0].id);
    }
  }, [brandId, orderedBrands]);

  const { data, isLoading } = useQuery({
    queryKey: ["evidenceSearch", brandId, deferredQuery, provider, sentiment],
    queryFn: () =>
      searchEvidence({
        brandId,
        query: deferredQuery,
        provider,
        sentiment,
        page: 1,
        pageSize: 30,
      }),
    enabled: Boolean(brandId),
  });

  return (
    <div className="page-stack">
      <section className="panel panel-hero">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Evidence</p>
            <h2 className="panel-title">Read the exact answer snippets behind the score</h2>
          </div>
        </div>

        <section className="panel surface-subtle">
          <div className="filter-rail">
            <select className="field" value={brandId} onChange={(event) => setBrandId(event.target.value)}>
              {orderedBrands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
            <input
              className="field search-field"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search evidence text, mentions, or context"
            />
            <select className="field" value={provider} onChange={(event) => setProvider(event.target.value)}>
              <option value="all">All providers</option>
              <option value="openai">ChatGPT</option>
              <option value="anthropic">Claude</option>
              <option value="gemini">Gemini</option>
            </select>
            <select className="field" value={sentiment} onChange={(event) => setSentiment(event.target.value)}>
              <option value="all">All sentiment</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          </div>
        </section>

        {isLoading || !data ? (
          <PageSkeleton title="Loading evidence explorer" cards={2} />
        ) : (
          <>
            <section className="panel surface-subtle">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">How To Read This</p>
                  <h3 className="section-title">Exact answer snippets that explain the score</h3>
                </div>
              </div>
              <p className="panel-copy">
                {evidenceSummary(data.total, data.query, provider, sentiment)}
              </p>
            </section>

            <div className="hero-strip compact-strip">
              <div className="metric-card">
                <p className="metric-label">Evidence Items</p>
                <div className="metric-value tone-positive">{data.total}</div>
                <p className="metric-subtitle">Filtered answer snapshots in the current view</p>
              </div>
              <div className="metric-card">
                <p className="metric-label">Active Query</p>
                <div className="metric-value tone-neutral">{data.query || "All"}</div>
                <p className="metric-subtitle">Keyword or phrase across evidence windows</p>
              </div>
              <div className="metric-card">
                <p className="metric-label">Provider Filter</p>
                <div className="metric-value tone-neutral">
                  {provider === "all" ? "All" : providerLabels[provider as keyof typeof providerLabels]}
                </div>
                <p className="metric-subtitle">Which AI answers are included in this view</p>
              </div>
            </div>

            <section className="panel">
              <div className="panel-head compact">
                <div>
                  <p className="eyebrow">Evidence Timeline</p>
                  <h3 className="section-title">Answer snippets and sentiment</h3>
                </div>
                <span className="panel-badge">{data.total}</span>
              </div>
              <div className="evidence-list">
                {data.evidence.map((item) => (
                  <article key={`${item.run_id}-${item.provider}-${item.mention}-${item.sentence_text}`} className="evidence-item">
                    <div className="evidence-head">
                      <span className={`pill ${providerTone[item.provider]}`}>{providerLabels[item.provider]}</span>
                      <span className={`pill ${sentimentTone(item.sentiment_score)}`}>{item.sentiment_label}</span>
                      <span className="pill pill-muted">{item.mention}</span>
                    </div>
                    <p>{item.sentence_text}</p>
                    <div className="evidence-foot">
                      <span>Run {item.run_id.slice(0, 8)}</span>
                      <span>Tone score {item.sentiment_score.toFixed(2)}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </section>
    </div>
  );
}
