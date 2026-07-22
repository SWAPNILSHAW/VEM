import { useMemo } from "react";

import type { AnalyzeProviderSummary, ProviderName, QueryRunResponse } from "../lib/api";
import { providerLabels } from "../lib/vemPro";
import { Badge, Card, Tabs } from "./ui";

interface ProviderComparisonTableProps {
  summaries: AnalyzeProviderSummary[];
  payloads: QueryRunResponse["providers"];
  activeProvider: ProviderName | "all";
  onProviderChange: (provider: ProviderName | "all") => void;
  onJumpToResponse?: (provider: ProviderName) => void;
}

const providerMarks: Record<ProviderName, string> = {
  openai: "OA",
  anthropic: "CL",
  gemini: "GM",
};

function sentimentVariant(sentiment: AnalyzeProviderSummary["sentiment"]) {
  if (sentiment === "positive") return "success";
  if (sentiment === "negative") return "danger";
  return "warning";
}

export function ProviderComparisonTable({
  summaries,
  payloads,
  activeProvider,
  onProviderChange,
  onJumpToResponse,
}: ProviderComparisonTableProps) {
  const latencyMap = useMemo(
    () => new Map(payloads.map((item) => [item.result.provider, item.result.latency_ms])),
    [payloads],
  );

  const filteredSummaries = activeProvider === "all"
    ? summaries
    : summaries.filter((item) => item.provider === activeProvider);

  return (
    <Card
      surface="glass"
      padding="lg"
      header={(
        <div className="section-head">
          <div>
            <p className="eyebrow">Provider comparison</p>
            <h3 className="section-title">Which model sees the brand, how fast, and with what confidence</h3>
          </div>
          <Tabs
            items={[
              { value: "all", label: "All models" },
              { value: "openai", label: "ChatGPT" },
              { value: "anthropic", label: "Claude" },
              { value: "gemini", label: "Gemini" },
            ]}
            value={activeProvider}
            onChange={onProviderChange}
          />
        </div>
      )}
    >
      <div className="provider-comparison-table">
        {filteredSummaries.map((summary) => (
          <article
            key={summary.provider}
            className={`provider-comparison-row ${onJumpToResponse ? "provider-comparison-row-interactive" : ""}`}
            role={onJumpToResponse ? "button" : undefined}
            tabIndex={onJumpToResponse ? 0 : undefined}
            onClick={onJumpToResponse ? () => onJumpToResponse(summary.provider) : undefined}
            onKeyDown={onJumpToResponse ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onJumpToResponse(summary.provider);
              }
            } : undefined}
          >
            <div className="provider-comparison-primary">
              <div className={`provider-mark provider-mark-${summary.provider}`}>{providerMarks[summary.provider]}</div>
              <div>
                <div className="provider-comparison-name">{providerLabels[summary.provider]}</div>
                <div className="provider-comparison-meta">
                  <Badge variant={summary.mentioned ? "success" : "danger"}>
                    {summary.mentioned ? "Mentioned" : "Not mentioned"}
                  </Badge>
                  <Badge variant={sentimentVariant(summary.sentiment)}>{summary.sentiment}</Badge>
                </div>
              </div>
            </div>

            <div className="provider-comparison-metric">
              <span>Visibility</span>
              <strong>{summary.visibility_score}</strong>
            </div>
            <div className="provider-comparison-metric">
              <span>Relevance</span>
              <strong>{summary.context_relevance}%</strong>
            </div>
            <div className="provider-comparison-metric">
              <span>Latency</span>
              <strong>{latencyMap.get(summary.provider) ?? "--"} ms</strong>
            </div>
            <div className="provider-comparison-metric">
              <span>Site signal</span>
              <strong>{summary.site_present ? `${summary.site_reference_count} refs` : "Missing"}</strong>
            </div>
            <div className="provider-comparison-note">
              <p>{summary.analytics_explanations.visibility_reason}</p>
              {onJumpToResponse ? <span className="table-subtext">Select this row to open the raw response.</span> : null}
            </div>
          </article>
        ))}
      </div>
    </Card>
  );
}
