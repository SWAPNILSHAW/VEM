import type { AnalyzeProviderSummary, AnalyzeResponse } from "../lib/api";
import { ProviderEvidencePanel } from "./ProviderEvidencePanel";

function sentimentColor(sentiment: string) {
  if (sentiment === "positive") return "var(--green)";
  if (sentiment === "negative") return "var(--red)";
  return "var(--text-secondary)";
}

function rankLabel(rank: string) {
  const labels: Record<string, string> = {
    top: "Top",
    middle: "Middle",
    low: "Low",
    not_mentioned: "Not Mentioned",
  };
  return labels[rank] ?? rank;
}

function priorityTone(priority: string) {
  if (priority === "high") return "badge-negative";
  if (priority === "medium") return "badge-medium";
  return "badge-success";
}

function scrollToEvidence(provider: string) {
  if (typeof document === "undefined") return;
  document.getElementById(`provider-evidence-${provider}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function VisibilityRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dash = (score / 100) * circumference;

  return (
    <div className="score-ring">
      <svg viewBox="0 0 80 80">
        <defs>
          <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        <circle className="score-ring-bg" cx="40" cy="40" r={radius} />
        <circle
          className="score-ring-fill"
          cx="40"
          cy="40"
          r={radius}
          strokeDasharray={`${dash} ${circumference}`}
          strokeDashoffset="0"
        />
      </svg>
      <div className="score-ring-label">{score}</div>
    </div>
  );
}

export function AnalyzeResultView({ data }: { data: AnalyzeResponse }) {
  const providerSummaryMap = new Map<string, AnalyzeProviderSummary>(
    data.provider_breakdown.map((summary) => [summary.provider, summary]),
  );

  const metricHelp = {
    visibility: "Visibility score = providers that mentioned the brand divided by total selected providers, scaled to 0-100.",
    mentions: "Mention count = total detected brand mentions across all provider responses.",
    sentiment: "Sentiment = average of mention-level sentiment windows for the tracked brand.",
    rank: "Rank = position of the first detected mention in the provider response.",
    context: "Context relevance = overlap between query intent terms and the mention evidence window.",
  };

  return (
    <div className="animate-in" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="result-strip">
        <div className="result-strip-item" title={metricHelp.visibility}>
          <div className="strip-metric">{data.visibility_score}</div>
          <div className="strip-label">Visibility Score</div>
        </div>
        <div className="result-strip-item" title={metricHelp.mentions}>
          <div className="strip-metric">{data.mention_count}</div>
          <div className="strip-label">Mentions</div>
        </div>
        <div className="result-strip-item" title={metricHelp.sentiment}>
          <div
            className="strip-metric"
            style={{ color: sentimentColor(data.sentiment), fontSize: 16, textTransform: "capitalize", marginTop: 4 }}
          >
            {data.sentiment}
          </div>
          <div className="strip-label">Sentiment</div>
        </div>
        <div className="result-strip-item" title={metricHelp.rank}>
          <div className="strip-metric" style={{ fontSize: 16, marginTop: 4 }}>{rankLabel(data.rank)}</div>
          <div className="strip-label">Ranking</div>
        </div>
        <div className="result-strip-item" title={metricHelp.context}>
          <div className="strip-metric">{data.context_relevance}%</div>
          <div className="strip-label">Context Rel.</div>
        </div>
        <div className="result-strip-item">
          <div className="strip-metric" style={{ fontSize: 16, marginTop: 4, textTransform: "capitalize" }}>{data.geo_priority}</div>
          <div className="strip-label">GEO Priority</div>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <div className="card-header" style={{ marginBottom: 16 }}>
          <div>
            <div className="card-label">Audit Summary</div>
            <div className="card-title">How The Metrics Connect To Evidence</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <span className="badge badge-neutral">{data.brand}</span>
          {data.product && <span className="badge badge-neutral">product: {data.product}</span>}
          {data.domain && <span className="badge badge-neutral">site: {data.domain}</span>}
          <span className={`badge ${priorityTone(data.geo_priority)}`}>{data.geo_priority} GEO priority</span>
        </div>

        <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.7, marginBottom: 14 }}>
          {data.site_visibility_explanation}
        </p>

        {data.matched_terms.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="card-label" style={{ marginBottom: 8 }}>Matched Brand Signals</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" as const }}>
              {data.matched_terms.map((term) => (
                <span key={term} className="badge badge-neutral">{term}</span>
              ))}
            </div>
          </div>
        )}

        {data.why_not_visible.length > 0 && (
          <div>
            <div className="card-label" style={{ marginBottom: 8 }}>Why Visibility Is Missing Or Incomplete</div>
            <div className="stack">
              {data.why_not_visible.map((reason) => (
                <div
                  key={reason}
                  className="rec-action-item"
                  style={{ fontSize: 14, padding: "10px 14px", background: "var(--bg-glass)", borderRadius: "var(--radius)", border: "1px solid var(--border)" }}
                >
                  {reason}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 20 }}>
        <div className="card-label" style={{ marginBottom: 16 }}>Provider Breakdown</div>
        <div style={{ display: "flex", alignItems: "center", gap: 24, marginBottom: 20 }}>
          <VisibilityRing score={data.visibility_score} />
          <div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
              Tracking <strong style={{ color: "var(--text-primary)" }}>{data.brand}</strong> across{" "}
              <strong style={{ color: "var(--text-primary)" }}>{data.provider_breakdown.length}</strong> providers.
            </div>
            <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" as const }}>
              {data.provider_breakdown.map((item) => (
                <span key={item.provider} className={`badge provider-badge-${item.provider}`}>
                  {item.provider}
                </span>
              ))}
            </div>
            <div style={{ marginTop: 6, fontSize: 11, color: "var(--text-tertiary)", fontFamily: "monospace" }}>
              run: {data.run_id}
            </div>
          </div>
        </div>

        <table className="comparison-table">
          <thead>
            <tr>
              <th>Provider</th>
              <th title={metricHelp.mentions}>Mentions</th>
              <th title={metricHelp.sentiment}>Sentiment</th>
              <th title={metricHelp.rank}>Rank</th>
              <th title={metricHelp.visibility}>Visibility</th>
              <th>Why This Rank?</th>
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {data.provider_breakdown.map((summary) => (
              <tr key={summary.provider}>
                <td>
                  <span className={`badge provider-badge-${summary.provider}`} style={{ textTransform: "capitalize" }}>
                    {summary.provider}
                  </span>
                </td>
                <td style={{ color: "var(--text-primary)", fontWeight: 700 }}>{summary.mention_count}</td>
                <td>
                  <span className={`badge badge-${summary.sentiment}`} style={{ textTransform: "capitalize" }}>
                    {summary.sentiment}
                  </span>
                </td>
                <td style={{ color: "var(--text-primary)" }}>{rankLabel(summary.rank)}</td>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div className="progress-bar" style={{ flex: 1, height: 5 }}>
                      <div className="progress-fill" style={{ width: `${summary.visibility_score}%` }} />
                    </div>
                    <span style={{ minWidth: 28, color: "var(--text-primary)", fontWeight: 700 }}>{summary.visibility_score}</span>
                  </div>
                </td>
                <td style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  {summary.analytics_explanations.rank_reason}
                </td>
                <td>
                  <button className="btn btn-secondary btn-sm" type="button" onClick={() => scrollToEvidence(summary.provider)}>
                    View Evidence
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.suggestions.length > 0 && (
        <div className="card" style={{ padding: 20 }}>
          <div className="card-label" style={{ marginBottom: 14 }}>GEO Recommendations</div>
          <div className="stack">
            {data.suggestions.map((suggestion) => (
              <div
                key={suggestion}
                className="rec-action-item"
                style={{ fontSize: 14, padding: "10px 14px", background: "var(--bg-glass)", borderRadius: "var(--radius)", border: "1px solid var(--border)" }}
              >
                {suggestion}
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="card-label" style={{ marginBottom: 12 }}>Prompt And Response Evidence</div>
        <div className="stack">
          {data.run.providers.map((payload) => (
            <ProviderEvidencePanel
              key={payload.result.provider}
              anchorId={`provider-evidence-${payload.result.provider}`}
              payload={payload}
              summary={providerSummaryMap.get(payload.result.provider)}
              focusBrandId={data.brand_id}
              focusBrandLabel={data.brand}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
