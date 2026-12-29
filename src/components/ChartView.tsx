import { useEffect, useMemo, useRef, useState } from "react";
import type { Config, Data, Layout } from "plotly.js";
import Plotly from "plotly.js-basic-dist-min";
import type { ChartType, Pivot } from "../types";
import { buildLayout, buildTraces } from "../lib/chart";

interface PlotProps {
  data: Data[];
  layout: Partial<Layout>;
  config: Partial<Config>;
}

/** react-plotly.js の代わりに、Plotly.react で描画と更新を行う薄いラッパー */
const Plot = ({ data, layout, config }: PlotProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    return () => {
      if (root) Plotly.purge(root);
    };
  }, []);

  useEffect(() => {
    if (ref.current) void Plotly.react(ref.current, data, layout, config);
  }, [data, layout, config]);

  return <div ref={ref} />;
};

const CONFIG: Partial<Config> = {
  displayModeBar: true,
  displaylogo: false,
  modeBarButtonsToRemove: ["select2d", "lasso2d", "autoScale2d"],
  toImageButtonOptions: { filename: "drop2graph", scale: 2 },
};

interface ChartViewProps {
  pivot: Pivot;
  allSeries: string[];
  yName: string;
  chartType: ChartType;
  logX: boolean;
  logY: boolean;
}

const ChartView = ({ pivot, allSeries, yName, chartType, logX, logY }: ChartViewProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(containerRef.current!);
    return () => observer.disconnect();
  }, []);

  const traces = useMemo(
    () => buildTraces(pivot, { chartType, allSeries, logX, logY }),
    [pivot, chartType, allSeries, logX, logY]
  );
  const layout = useMemo(
    () => buildLayout(pivot, { xName: pivot.xName, yName, chartType, logX, logY, ...size }),
    [pivot, yName, chartType, logX, logY, size]
  );

  return (
    <div ref={containerRef} className="h-full overflow-hidden" role="img" aria-label={`${pivot.xName}に対する${yName}のグラフ`}>
      {size.width > 0 && size.height > 0 && <Plot data={traces} layout={layout} config={CONFIG} />}
    </div>
  );
};

export default ChartView;
