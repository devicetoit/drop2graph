import type { Aggregation, Axes, AxisChoice, ChartType, Column } from "../types";
import { Field, Select, Toggle } from "./ui";

const CHART_TYPES: Record<ChartType, string> = {
  "line-markers": "折れ線＋点",
  line: "折れ線",
  scatter: "散布図",
  bar: "棒グラフ",
};
const AGGREGATIONS: Record<Aggregation, string> = {
  last: "最後の値",
  mean: "平均",
  sum: "合計",
  min: "最小",
  max: "最大",
  count: "件数",
};

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));

export interface PlotSettings {
  chartType: ChartType;
  aggregation: Aggregation;
  logX: boolean;
  logY: boolean;
}

interface PlotToolbarProps {
  columns: Map<string, Column>;
  axes: Axes;
  onAxesChange: (choice: AxisChoice) => void;
  settings: PlotSettings;
  onSettingsChange: (settings: PlotSettings) => void;
  canLogX: boolean;
  canLogY: boolean;
}

export const PlotToolbar = (props: PlotToolbarProps) => {
  const { columns, axes, onAxesChange, settings, onSettingsChange, canLogX, canLogY } = props;
  const columnOptions = [...columns.values()].map(({ key, display }) => (
    <option key={key} value={key}>
      {display}
    </option>
  ));
  const update = (patch: Partial<PlotSettings>) => onSettingsChange({ ...settings, ...patch });

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 xl:flex xl:items-end">
      <Field label="X軸" className="xl:flex-1">
        <Select value={axes.x} onChange={(event) => onAxesChange({ x: event.target.value })}>
          {columnOptions}
        </Select>
      </Field>
      <Field label="Y軸" className="xl:flex-1">
        <Select value={axes.y} onChange={(event) => onAxesChange({ y: event.target.value })}>
          {columnOptions}
        </Select>
      </Field>
      <Field label="系列の分け方" className="xl:flex-1">
        <Select value={axes.series} onChange={(event) => onAxesChange({ series: event.target.value })}>
          <option value="">分けない</option>
          {columnOptions}
        </Select>
      </Field>
      <Field label="グラフの種類" className="xl:flex-1">
        <Select
          value={settings.chartType}
          onChange={(event) => update({ chartType: event.target.value as ChartType })}
        >
          {options(CHART_TYPES)}
        </Select>
      </Field>
      <Field label="同じXの値が複数あるとき" className="xl:flex-1">
        <Select
          value={settings.aggregation}
          onChange={(event) => update({ aggregation: event.target.value as Aggregation })}
        >
          {options(AGGREGATIONS)}
        </Select>
      </Field>
      <div role="group" aria-label="対数目盛" className="min-w-0">
        <span className="mb-1 block text-xs text-ink-soft">対数目盛</span>
        <div className="flex gap-1">
          <Toggle pressed={settings.logX && canLogX} disabled={!canLogX} onClick={() => update({ logX: !settings.logX })}>
            X軸
          </Toggle>
          <Toggle pressed={settings.logY && canLogY} disabled={!canLogY} onClick={() => update({ logY: !settings.logY })}>
            Y軸
          </Toggle>
        </div>
      </div>
    </div>
  );
};
