import type { AnalyzeResponse } from "../lib/api";
import { providerLabels } from "../lib/vemPro";
import { Badge, Card } from "./ui";

interface WhyNotVisiblePanelProps {
  data: AnalyzeResponse;
}

export function WhyNotVisiblePanel({ data }: WhyNotVisiblePanelProps) {
  const missingProviders = data.provider_breakdown.filter((item) => !item.mentioned);
  const weakRelevanceProviders = data.provider_breakdown.filter(
    (item) => item.context_relevance < 55 || !item.site_present,
  );
  const competitorDominance = data.why_not_visible.filter((item) =>
    /competitor|alternative|versus|compare|comparison|dominan/i.test(item),
  );

  return (
    <Card
      surface="solid"
      padding="lg"
      header={(
        <div className="section-head">
          <div>
            <p className="eyebrow">Why not visible</p>
            <h3 className="section-title">Explainability layer for the score</h3>
          </div>
          <Badge variant={missingProviders.length > 0 ? "danger" : "success"}>
            {missingProviders.length > 0 ? "Active blockers" : "Mostly healthy"}
          </Badge>
        </div>
      )}
    >
      <div className="why-panel-list">
        <div className="why-panel-item">
          <strong>Missing mentions</strong>
          <p>
            {missingProviders.length > 0
              ? `${data.brand} is absent in ${missingProviders.map((item) => providerLabels[item.provider]).join(", ")}.`
              : `${data.brand} is at least mentioned by every selected provider.`}
          </p>
        </div>
        <div className="why-panel-item">
          <strong>Weak relevance</strong>
          <p>
            {weakRelevanceProviders.length > 0
              ? `${weakRelevanceProviders.map((item) => providerLabels[item.provider]).join(", ")} returned lower context relevance or missed the official site reference.`
              : "The current run stayed aligned with the prompt intent across providers."}
          </p>
        </div>
        <div className="why-panel-item">
          <strong>Competitor dominance</strong>
          <p>
            {competitorDominance.length > 0
              ? competitorDominance.join(" ")
              : "No explicit competitor-overwrite signal was returned, so the current weakness looks more like omission than displacement."}
          </p>
        </div>
      </div>

      {data.why_not_visible.length > 0 ? (
        <div className="why-panel-footnote">
          {data.why_not_visible.map((reason) => (
            <div key={reason} className="why-panel-reason">
              {reason}
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
