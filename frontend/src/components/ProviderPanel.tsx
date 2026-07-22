import type { ProviderPayload } from "../lib/api";

const ABBR: Record<string, string> = {
  openai: "OAI",
  anthropic: "ANT",
  gemini: "GEM",
};

const PROVIDER_LABELS: Record<string, string> = {
  "openai": "ChatGPT",
  "anthropic": "Claude",
  "gemini": "Gemini",
};

export function ProviderPanel({
  payload,
  focusBrandId,
  focusBrandLabel,
}: {
  payload: ProviderPayload;
  focusBrandId?: string;
  focusBrandLabel?: string;
}) {
  const mentions = focusBrandId
    ? payload.mentions.filter((m) => m.brand_id === focusBrandId)
    : payload.mentions;

  const sentiments = focusBrandId
    ? payload.sentiments.filter((s) => s.brand_id === focusBrandId)
    : payload.sentiments;

  const provider = payload.result.provider;
  const statusClass = payload.result.status === "cached" ? "badge-cached" : `badge-${payload.result.status}`;

  return (
    <article className="provider-card animate-in">
      <header className="provider-card-header">
        <div className="provider-card-info">
          <div className={`provider-avatar ${provider}`}>
            {ABBR[provider] ?? provider.substring(0, 3).toUpperCase()}
          </div>
          <div>
            <div className="provider-name">
              {PROVIDER_LABELS[provider] ?? provider} ({provider})
            </div>
            <div className="provider-model">{payload.result.model}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
            {payload.result.latency_ms > 0 ? `${payload.result.latency_ms}ms` : ""}
          </span>
          <span className={`badge ${statusClass}`}>{payload.result.status}</span>
        </div>
      </header>

      <div className="provider-card-body">
        {payload.result.error_message && (
          <div className="info-banner" style={{ marginBottom: 14, borderColor: "var(--red-subtle)", background: "var(--red-subtle)" }}>
            <span className="info-banner-icon">WARN</span>
            <span>{payload.result.error_message}</span>
          </div>
        )}

        <p className="provider-response-text">
          {payload.result.response_text || "No response returned from this provider."}
        </p>

        {/* Mentions */}
        {mentions.length > 0 && (
          <div className="provider-mentions-section">
            <div className="provider-mentions-title">
              {focusBrandLabel ? `${focusBrandLabel} Mentions (${mentions.length})` : `Entity Mentions (${mentions.length})`}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 4 }}>
              {mentions.map((m, i) => (
                <span key={i} className="mention-chip" title={m.sentence_text}>
                  <span
                    className="mention-chip-dot"
                    style={{
                      background:
                        m.detection_source === "catalog"
                          ? "var(--accent)"
                          : m.detection_source === "spacy"
                          ? "var(--green)"
                          : "var(--yellow)",
                    }}
                  />
                  {m.alias}
                  <span style={{ color: "var(--text-tertiary)", fontSize: 10 }}>
                    {(m.confidence * 100).toFixed(0)}%
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Sentiment windows */}
        {sentiments.length > 0 && (
          <div className="provider-mentions-section">
            <div className="provider-mentions-title">
              Sentiment Contexts ({sentiments.length})
            </div>
            <div className="stack">
              {sentiments.map((s, i) => (
                <div key={i}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span className={`badge badge-${s.label}`} style={{ textTransform: "capitalize" }}>{s.label}</span>
                    <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                      score: {s.score.toFixed(2)} | conf: {(s.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className={`sentiment-window ${s.label}`}>{s.window_text}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mentions.length === 0 && payload.result.response_text && (
          <div className="provider-mentions-section">
            <div style={{ fontSize: 13, color: "var(--text-tertiary)", display: "flex", gap: 6, alignItems: "center" }}>
              <span>INFO</span>
              {focusBrandLabel
                ? `${focusBrandLabel} was not detected in this response.`
                : "No entity mentions detected in this response."}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
