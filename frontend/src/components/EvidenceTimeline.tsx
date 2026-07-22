import { useMemo } from "react";

import type { ProviderName } from "../lib/api";
import { providerLabels } from "../lib/vemPro";
import { Badge, Card, Tabs } from "./ui";

export interface TimelineEvidenceItem {
  id: string;
  provider: ProviderName;
  sentimentLabel: string;
  sentimentScore: number;
  text: string;
  runId: string;
  createdAt?: string;
  tag?: string;
}

interface EvidenceTimelineProps {
  title?: string;
  items: TimelineEvidenceItem[];
  activeProvider: ProviderName | "all";
  onProviderChange: (provider: ProviderName | "all") => void;
}

function sentimentVariant(score: number) {
  if (score > 0.15) return "success";
  if (score < -0.15) return "danger";
  return "warning";
}

function formatTime(value?: string) {
  if (!value) return "Most recent signal";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function EvidenceTimeline({
  title = "Evidence timeline",
  items,
  activeProvider,
  onProviderChange,
}: EvidenceTimelineProps) {
  const filtered = useMemo(() => {
    const providerFiltered = activeProvider === "all"
      ? items
      : items.filter((item) => item.provider === activeProvider);

    return [...providerFiltered].sort((left, right) => {
      if (!left.createdAt && !right.createdAt) return 0;
      if (!left.createdAt) return 1;
      if (!right.createdAt) return -1;
      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });
  }, [activeProvider, items]);

  return (
    <Card
      surface="glass"
      padding="lg"
      header={(
        <div className="section-head">
          <div>
            <p className="eyebrow">Evidence timeline</p>
            <h3 className="section-title">{title}</h3>
          </div>
          <Tabs
            items={[
              { value: "all", label: "All" },
              { value: "openai", label: providerLabels.openai },
              { value: "anthropic", label: providerLabels.anthropic },
              { value: "gemini", label: providerLabels.gemini },
            ]}
            value={activeProvider}
            onChange={onProviderChange}
          />
        </div>
      )}
    >
      <div className="evidence-timeline">
        {filtered.map((item) => (
          <article key={item.id} className="timeline-item">
            <div className="timeline-rail">
              <span className="timeline-dot" />
              <span className="timeline-line" />
            </div>
            <div className="timeline-card">
              <div className="timeline-head">
                <div className="timeline-head-main">
                  <span className={`provider-mark provider-mark-${item.provider}`}>{providerLabels[item.provider].slice(0, 1)}</span>
                  <div>
                    <div className="timeline-provider">{providerLabels[item.provider]}</div>
                    <div className="timeline-time">{formatTime(item.createdAt)}</div>
                  </div>
                </div>
                <div className="timeline-badges">
                  <Badge variant={sentimentVariant(item.sentimentScore)}>{item.sentimentLabel}</Badge>
                  {item.tag ? <Badge variant="neutral">{item.tag}</Badge> : null}
                </div>
              </div>
              <p>{item.text}</p>
              <div className="timeline-foot">Run {item.runId.slice(0, 8)}</div>
            </div>
          </article>
        ))}
        {filtered.length === 0 ? <div className="empty-inline-state">No evidence matched this filter yet.</div> : null}
      </div>
    </Card>
  );
}
