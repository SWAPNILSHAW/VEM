from __future__ import annotations

from app.models.schemas import BrandMetricsResponse, Recommendation


class RecommendationEngine:
    def build(self, metrics: BrandMetricsResponse) -> list[Recommendation]:
        brand_id = metrics.brand.id
        recommendations: list[Recommendation] = []

        if metrics.coverage < 0.35:
            recommendations.append(
                Recommendation(
                    brand_id=brand_id,
                    priority="high",
                    title="Help the brand appear in more AI answers",
                    rationale="Right now the brand shows up in too few important prompts, so customers may not see it when they ask AI tools for recommendations.",
                    suggested_actions=[
                        "Publish simple comparison pages and FAQs around the questions buyers ask most often.",
                        "Make the homepage and product pages clearer about what the brand does and who it is for.",
                    ],
                )
            )

        if metrics.average_sentiment < -0.1:
            recommendations.append(
                Recommendation(
                    brand_id=brand_id,
                    priority="high",
                    title="Fix negative brand descriptions",
                    rationale="Recent AI answers describe the brand more negatively than positively, which can hurt trust before a user ever clicks through.",
                    suggested_actions=[
                        "Review the exact sentences where the brand is described negatively and note the repeated themes.",
                        "Add clearer proof points, documentation, and trust signals that answer those concerns.",
                    ],
                )
            )

        if metrics.coverage >= 0.35 and metrics.average_sentiment >= 0.1 and metrics.share_of_voice < 0.2:
            recommendations.append(
                Recommendation(
                    brand_id=brand_id,
                    priority="medium",
                    title="Expand visibility into more buying moments",
                    rationale="The brand is seen positively, but it still appears less often than competitors in the full set of tracked answers.",
                    suggested_actions=[
                        "Create pages for nearby use cases where competitors are being mentioned more often.",
                        "Use clearer category language across the site so AI tools connect the brand to more search intents.",
                    ],
                )
            )

        if not recommendations:
            recommendations.append(
                Recommendation(
                    brand_id=brand_id,
                    priority="low",
                    title="Keep the current momentum going",
                    rationale="The brand is performing steadily in the current prompt set, so the best next step is to keep monitoring and add fresh questions over time.",
                    suggested_actions=[
                        "Run the same scan weekly so you can spot changes early.",
                        "Add a few new prompts each month so the dashboard keeps reflecting real buyer questions.",
                    ],
                )
            )
        return recommendations
