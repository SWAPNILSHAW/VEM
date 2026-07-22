import { createElement, forwardRef } from "react";
import ReactEChartsCore from "echarts-for-react/lib/core";
import type { EChartsReactProps } from "echarts-for-react/lib/types";
import * as echarts from "echarts/core";
import {
  GraphicComponent,
  GridComponent,
  LegendComponent,
  RadarComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import {
  BarChart,
  GaugeChart,
  HeatmapChart,
  LineChart,
  PieChart,
  RadarChart,
  ScatterChart,
} from "echarts/charts";
import { LegacyGridContainLabel } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  GraphicComponent,
  GridComponent,
  LegendComponent,
  RadarComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
  BarChart,
  GaugeChart,
  HeatmapChart,
  LegacyGridContainLabel,
  LineChart,
  PieChart,
  RadarChart,
  ScatterChart,
  CanvasRenderer,
]);

const ReactECharts = forwardRef<InstanceType<typeof ReactEChartsCore>, EChartsReactProps>(
  (props, ref) => createElement(ReactEChartsCore, { ...props, echarts, ref }),
);

ReactECharts.displayName = "ReactECharts";

export { echarts };
export default ReactECharts;
