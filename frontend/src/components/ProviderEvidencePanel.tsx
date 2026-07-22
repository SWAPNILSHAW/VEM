import { useMemo, useState } from "react";

import type { AnalyzeProviderSummary, ProviderPayload } from "../lib/api";

const PROVIDER_LABELS: Record<string, string> = {
  openai: "ChatGPT",
  anthropic: "Claude",
  gemini: "Gemini",
};

function highlightResponse(text: string, tokens: string[]) {
  if (!text || tokens.length === 0) {
    return text;
  }

  const escapedTokens = tokens
    .map((token) => token.trim())
    .filter(Boolean)
    .sort((left, right) => right.length - left.length)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (escapedTokens.length === 0) {
    return text;
  }

  const pattern = new RegExp(`(${escapedTokens.join("|")})`, "gi");
  const parts = text.split(pattern);

  return parts.map((part, index) => {
    const isMatch = tokens.some((token) => token.toLowerCase() === part.toLowerCase());
    return isMatch ? (
      <mark
        key={`${part}-${index}`}
        style={{
          background: "rgba(99, 102, 241, 0.18)",
          color: "var(--text-primary)",
          borderRadius: 4,
          padding: "0 2px",
        }}
      >
        {part}
      </mark>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    );
  });
}

async function copyText(value: string) {
  if (!value || typeof navigator === "undefined" || !navigator.clipboard) {
    return;
  }
  await navigator.clipboard.writeText(value);
}

export function ProviderEvidencePanel({
  payload,
  summary,
  focusBrandId,
  focusBrandLabel,
  anchorId,
}: {
  payload: ProviderPayload;
  summary?: AnalyzeProviderSummary;
  focusBrandId?: string;
  focusBrandLabel?: string;
  anchorId?: string;
}) {
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [showFullResponse, setShowFullResponse] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "prompt" | "response">("idle");

  const mentions = focusBrandId
    ? payload.mentions.filter((item) => item.brand_id === focusBrandId)
    : payload.mentions;
  const sentiments = focusBrandId
    ? payload.sentiments.filter((item) => item.brand_id === focusBrandId)
    : payload.sentiments;

  const providerName = PROVIDER_LABELS[payload.result.provider] ?? payload.result.provider;
  const highlightTokens = useMemo(
    () => Array.from(new Set([...(summary?.matched_terms ?? []), ...mentions.map((item) => item.alias), focusBrandLabel ?? ""].filter(Boolean))),
    [focusBrandLabel, mentions, summary?.matched_terms],
  );

  const promptText = payload.result.prompt_text || "";
  const responseText = payload.result.original_response_text || payload.result.response_text || "";
  const visiblePrompt = showFullPrompt || promptText.length <= 380 ? promptText : `${promptText.slice(0, 380)}...`;
  const visibleResponse = showFullResponse || responseText.length <= 800 ? responseText : `${responseText.slice(0, 800)}...`;
  const statusClass = payload.result.status === "cached" ? "badge-cached" : `badge-${payload.result.status}`;
  const matchedEvidence = highlightResponse(visibleResponse, highlightTokens);

  const metadataItems = [
    { label: "Provider", value: payload.result.provider },
    { label: "Model", value: payload.result.model },
    { label: "Latency", value: payload.result.latency_ms ? `${payload.result.latency_ms} ms` : "n/a" },
    { label: "Status", value: payload.result.status },
    { label: "Cache", value: payload.result.cached ? "hit" : "miss" },
    { label: "Request ID", value: payload.result.request_id || "n/a" },
  ];

  return (
    <article id={anchorId} className="provider-card animate-in" style={{ scrollMarginTop: 96 }}>
      <header className="provider-card-header">
        <div className="provider-card-info">
          <div className={`provider-avatar ${payload.result.provider}`}>{payload.result.provider.slice(0, 3).toUpperCase()}</div>
          <div>
            <div className="provider-name">
              {providerName} ({payload.result.provider})
            </div>
            <div className="provider-model">{payload.result.model}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const }}>
          <span className={`badge ${statusClass}`}>{payload.result.status}</span>
          {payload.result.cached && <span className="badge badge-cached">cache hit</span>}
          {summary?.mentioned && <span className="badge badge-success">brand detected</span>}
        </div>
      </header>

      <div className="provider-card-body">
        <div className="grid-3" style={{ marginBottom: 16 }}>
          {metadataItems.map((item) => (
            <div key={item.label} className="evidence-card" style={{ padding: 12 }}>
              <div className="card-label" style={{ marginBottom: 6 }}>{item.label}</div>
              <div style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.5, wordBreak: "break-word" }}>
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {(payload.result.status === "error" || payload.result.error_message) && (
          <div
            className="info-banner"
            style={{ marginBottom: 16, borderColor: "rgba(239, 68, 68, 0.35)", background: "rgba(239, 68, 68, 0.12)" }}
          >
            <span className="info-banner-icon">ERR</span>
            <div>
              <strong style={{ color: "var(--text-primary)" }}>Provider failure</strong>
              <div>{payload.result.error_message || "The provider returned an error without a message."}</div>
            </div>
          </div>
        )}

        <div className="stack" style={{ marginBottom: 16 }}>
          <div className="card" style={{ padding: 16 }}>
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="card-label">Prompt Sent To Model</div>
                <div className="card-title" style={{ fontSize: 16 }}>Exact Provider Prompt</div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() => setShowFullPrompt((current) => !current)}
                >
                  {showFullPrompt ? "Collapse" : "Expand"}
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  onClick={async () => {
                    await copyText(promptText);
                    setCopyState("prompt");
                    window.setTimeout(() => setCopyState("idle"), 1200);
                  }}
                >
                  {copyState === "prompt" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <div className="provider-response-text" style={{ maxHeight: "none", whiteSpace: "pre-wrap" }}>
              {visiblePrompt || "No prompt text captured for this provider."}
            </div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="card-label">Model Response</div>
                <div className="card-title" style={{ fontSize: 16 }}>Exact Provider Output</div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() => setShowFullResponse((current) => !current)}
                >
                  {showFullResponse ? "Collapse" : "Expand"}
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  onClick={async () => {
                    await copyText(responseText);
                    setCopyState("response");
                    window.setTimeout(() => setCopyState("idle"), 1200);
                  }}
                >
                  {copyState === "response" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <div className="provider-response-text" style={{ maxHeight: "none", whiteSpace: "pre-wrap" }}>
              {matchedEvidence || "No response returned from this provider."}
            </div>
          </div>
        </div>

        {summary && (
          <div className="grid-2" style={{ marginBottom: 16 }}>
            <div className="evidence-card">
              <div className="card-label" style={{ marginBottom: 8 }}>Why The Metric Looks Like This</div>
              <div className="stack">
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{summary.analytics_explanations.mention_reason}</div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{summary.analytics_explanations.sentiment_reason}</div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{summary.analytics_explanations.rank_reason}</div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{summary.analytics_explanations.visibility_reason}</div>
              </div>
            </div>
            <div className="evidence-card">
              <div className="card-label" style={{ marginBottom: 8 }}>Provider-Level Explanation</div>
              <div className="stack">
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  Rank reasoning: {summary.analytics_explanations.rank_reason}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  Site trace: {summary.site_explanation}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  Matched terms: {summary.matched_terms.length > 0 ? summary.matched_terms.join(", ") : "none"}
                </div>
              </div>
            </div>
          </div>
        )}

        {mentions.length > 0 && (
          <div className="provider-mentions-section">
            <div className="provider-mentions-title">
              {focusBrandLabel ? `${focusBrandLabel} evidence (${mentions.length})` : `Entity mentions (${mentions.length})`}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6 }}>
              {mentions.map((mention, index) => (
                <span key={`${mention.alias}-${index}`} className="mention-chip" title={mention.sentence_text}>
                  <span
                    className="mention-chip-dot"
                    style={{
                      background:
                        mention.detection_source === "catalog"
                          ? "var(--accent)"
                          : mention.detection_source === "spacy"
                            ? "var(--green)"
                            : "var(--yellow)",
                    }}
                  />
                  {mention.alias}
                  <span style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                    {(mention.confidence * 100).toFixed(0)}%
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {sentiments.length > 0 && (
          <div className="provider-mentions-section">
            <div className="provider-mentions-title">Sentiment windows ({sentiments.length})</div>
            <div className="stack">
              {sentiments.map((sentiment, index) => (
                <div key={`${sentiment.brand_id}-${index}`}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span className={`badge badge-${sentiment.label}`} style={{ textTransform: "capitalize" }}>
                      {sentiment.label}
                    </span>
                    <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                      score: {sentiment.score.toFixed(2)} | conf: {(sentiment.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className={`sentiment-window ${sentiment.label}`}>{sentiment.window_text}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
