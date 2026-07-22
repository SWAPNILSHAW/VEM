import { motion } from "framer-motion";

import { Badge, Button, Card } from "./ui";

export type InsightSeverity = "high" | "medium" | "low";

interface InsightCardProps {
  title: string;
  description: string;
  severity: InsightSeverity;
  action?: string;
  onAction?: () => void;
}

const severityCopy: Record<InsightSeverity, { label: string; variant: "danger" | "warning" | "success" }> = {
  high: { label: "Needs attention", variant: "danger" },
  medium: { label: "Watch closely", variant: "warning" },
  low: { label: "Opportunity", variant: "success" },
};

export function InsightCard({ title, description, severity, action, onAction }: InsightCardProps) {
  const tone = severityCopy[severity];

  return (
    <motion.div layout>
      <Card surface="glass" padding="md" interactive className={`insight-card insight-card-${severity}`}>
        <div className="insight-card-head">
          <Badge variant={tone.variant}>{tone.label}</Badge>
        </div>
        <h3>{title}</h3>
        <p>{description}</p>
        {action ? (
          <Button variant="ghost" size="sm" onClick={onAction}>
            {action}
          </Button>
        ) : null}
      </Card>
    </motion.div>
  );
}
