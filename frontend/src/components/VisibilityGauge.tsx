import { useMemo } from "react";

import ReactECharts from "../lib/echarts";
import { Card } from "./ui";

interface VisibilityGaugeProps {
  score: number;
  title?: string;
  subtitle?: string;
}

function gaugeColor(score: number) {
  if (score < 40) return "#ff6b6b";
  if (score < 70) return "#f5b942";
  return "#18c29c";
}

export function VisibilityGauge({
  score,
  title = "Visibility score",
  subtitle = "How often your brand is surfaced early and clearly",
}: VisibilityGaugeProps) {
  const color = gaugeColor(score);
  const option = useMemo(
    () => ({
      series: [
        {
          type: "gauge" as const,
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          radius: "100%",
          axisLine: {
            lineStyle: {
              width: 18,
              color: [[1, "rgba(255,255,255,0.08)"]],
            },
          },
          progress: {
            show: true,
            width: 18,
            roundCap: true,
            itemStyle: { color },
          },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          pointer: { show: false },
          anchor: { show: false },
          detail: {
            valueAnimation: true,
            formatter: "{value}",
            color: "#f3f7fb",
            fontSize: 34,
            fontWeight: 700,
            offsetCenter: [0, "-4%"],
          },
          title: {
            offsetCenter: [0, "52%"],
            color: "#8fa2bb",
            fontSize: 13,
          },
          data: [{ value: score, name: subtitle }],
        },
      ],
    }),
    [color, score, subtitle],
  );

  return (
    <Card surface="solid" padding="lg" className="visibility-gauge-card">
      <div className="metric-block-label">{title}</div>
      <ReactECharts option={option} style={{ height: 230 }} />
    </Card>
  );
}
