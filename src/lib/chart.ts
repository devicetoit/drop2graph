import type { Data, Layout, PlotType } from "plotly.js";
import type { ChartType, Pivot } from "../types";
import { isDateText, isMostlyNumeric, normalizeDateText } from "./columns";

/** 色覚の多様性を考慮して検証済みの並び。順番を変えると隣り合う色が見分けにくくなる */
const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
/** 9系列目以降は色が一巡するので、線種と記号を変えて区別する */
const DASHES = ["solid", "dash", "dot", "dashdot"] as const;
const SYMBOLS = ["circle", "square", "diamond", "triangle-up"] as const;

const INK = "#15302a";
const INK_SOFT = "#4b635b";
const RULE = "#c3d6d0";
const RULE_MINOR = "#e8f1ee";
const FONT = '"BIZ UDPGothic", "Hiragino Sans", "Noto Sans JP", sans-serif';
const MAX_NAME_LENGTH = 28;
/** これを超えると点の印の描画が極端に重くなり、重なって読めなくもなる */
const MAX_LINE_MARKERS = 5000;

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;
/** 目盛の間隔（ミリ秒、または M+月数）ごとの日付の書式 */
const DATE_TICKS = [
  { dtickrange: [null, SECOND], value: "%H:%M:%S.%L\n%Y/%m/%d" },
  { dtickrange: [SECOND, 60 * SECOND], value: "%H:%M:%S\n%Y/%m/%d" },
  { dtickrange: [60 * SECOND, DAY], value: "%H:%M\n%Y/%m/%d" },
  { dtickrange: [DAY, "M1"], value: "%m/%d\n%Y年" },
  { dtickrange: ["M1", "M12"], value: "%Y/%m" },
  { dtickrange: ["M12", null], value: "%Y年" },
];

type AxisType = "linear" | "log" | "date" | "category";

const detectAxisType = (values: unknown[]): AxisType => {
  if (!values.length || isMostlyNumeric(values)) return "linear";
  if (values.every(isDateText)) return "date";
  return "category";
};

export const isNumericX = (pivot: Pivot) =>
  pivot.rows.length > 0 && detectAxisType(pivot.rows.map((row) => row.x)) === "linear";

export const isNumericY = (pivot: Pivot) =>
  detectAxisType(pivot.rows.flatMap((row) => row.cells.filter((cell) => cell !== undefined && cell !== null))) ===
  "linear";

/** 数値の軸に置けない（「N/A」などの文字の）点の数 */
export const countNonNumeric = (pivot: Pivot): number => {
  const numericX = isNumericX(pivot);
  const numericY = isNumericY(pivot);
  let count = 0;
  for (const { x, cells } of pivot.rows)
    for (const cell of cells) {
      if (cell === undefined || cell === null) continue;
      if ((numericX && typeof x !== "number") || (numericY && typeof cell !== "number")) count += 1;
    }
  return count;
};

const isHiddenByLog = (x: unknown, y: unknown, logX: boolean, logY: boolean) =>
  (logX && typeof x === "number" && x <= 0) || (logY && typeof y === "number" && y <= 0);

/** 対数軸に描けない（0以下の）点の数 */
export const countHiddenByLog = (pivot: Pivot, logX: boolean, logY: boolean): number => {
  let count = 0;
  for (const row of pivot.rows)
    for (const cell of row.cells)
      if (typeof cell === "number" && isHiddenByLog(row.x, cell, logX, logY)) count += 1;
  return count;
};

const shorten = (name: string) =>
  name.length > MAX_NAME_LENGTH ? `${name.slice(0, MAX_NAME_LENGTH - 1)}…` : name;
// Plotly は文字列中のタグを解釈するため、データ由来の文字は無効化する
const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const countPoints = (pivot: Pivot) =>
  pivot.rows.reduce((sum, row) => sum + row.cells.filter((cell) => cell !== undefined).length, 0);

export const omitsMarkers = (pivot: Pivot, chartType: ChartType) =>
  chartType === "line-markers" && countPoints(pivot) > MAX_LINE_MARKERS;

interface TraceOptions {
  chartType: ChartType;
  /** 絞り込み前の全系列。系列の色を固定するために使う */
  allSeries: string[];
  logX: boolean;
  logY: boolean;
}

export const buildTraces = (pivot: Pivot, { chartType, allSeries, logX, logY }: TraceOptions): Data[] => {
  const xType = detectAxisType(pivot.rows.map((row) => row.x));
  const numericY = isNumericY(pivot);
  const toX = (x: unknown) => {
    if (xType === "linear") return x as number;
    return xType === "date" ? normalizeDateText(String(x)) : String(x);
  };
  const mode = omitsMarkers(pivot, chartType)
    ? "lines"
    : { "line-markers": "lines+markers", line: "lines", scatter: "markers", bar: undefined }[chartType];
  return pivot.seriesNames.map((name, column) => {
    // 絞り込みで系列が減っても同じ色を保つため、全データでの位置から色を決める
    const slot = Math.max(allSeries.indexOf(name), 0);
    const color = SERIES_COLORS[slot % SERIES_COLORS.length];
    const lap = Math.floor(slot / SERIES_COLORS.length) % DASHES.length;
    // その系列に行がない X は飛ばして線をつなぎ、値が空の行では線を切る
    const rows = pivot.rows.filter(
      (row) => row.cells[column] !== undefined && (xType !== "linear" || typeof row.x === "number")
    );
    const base = {
      name: escapeHtml(shorten(name)),
      x: rows.map((row) => toX(row.x)),
      // 0以下の値をそのまま渡すと、対数軸では線が真下へ落ちて見える
      y: rows.map(({ x, cells }) => {
        const y = cells[column] as number | string | null;
        return isHiddenByLog(x, y, logX, logY) || (numericY && typeof y !== "number") ? null : y;
      }),
    };
    if (chartType === "bar") {
      return { ...base, type: "bar" as PlotType, marker: { color, pattern: { shape: ["", "/", "x", "."][lap] } } } as Data;
    }
    return {
      ...base,
      type: "scatter",
      mode,
      line: { color, width: 2, dash: DASHES[lap] },
      marker: { color, size: 8, symbol: SYMBOLS[lap], line: { color: "#ffffff", width: 1 } },
    } as Data;
  });
};

interface LayoutOptions {
  xName: string;
  yName: string;
  chartType: ChartType;
  logX: boolean;
  logY: boolean;
  width: number;
  height: number;
}

export const buildLayout = (pivot: Pivot, options: LayoutOptions): Partial<Layout> => {
  const { xName, yName, chartType, logX, logY, width, height } = options;
  const isNarrow = width < 640;
  const xType = detectAxisType(pivot.rows.map((row) => row.x));
  const yType = isNumericY(pivot) ? "linear" : "category";

  const axis = (name: string, type: AxisType, log: boolean) => ({
    title: { text: escapeHtml(name), font: { size: 13, color: INK }, standoff: 12 },
    type: log && type === "linear" ? "log" : type,
    automargin: true,
    gridcolor: RULE,
    linecolor: INK_SOFT,
    mirror: true,
    showline: true,
    zerolinecolor: INK_SOFT,
    zerolinewidth: 1,
    exponentformat: "power",
    minexponent: 5,
    minor: { showgrid: type !== "category", gridcolor: RULE_MINOR },
    ...(type === "date" && { tickformatstops: DATE_TICKS }),
  });

  return {
    width,
    height,
    font: { family: FONT, size: 12, color: INK_SOFT },
    margin: { l: 56, r: 24, t: 44, b: 60 },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    barmode: "group",
    showlegend: pivot.seriesNames.length > 1,
    legend: isNarrow ? { orientation: "h", x: 0, y: -0.2, yanchor: "top" } : { x: 1.02, y: 1 },
    hovermode: chartType === "scatter" ? "closest" : "x unified",
    hoverlabel: { bgcolor: "#ffffff", bordercolor: RULE, font: { family: FONT, color: INK } },
    modebar: { bgcolor: "transparent", color: "#78908a", activecolor: "#0b6b57", orientation: "h" },
    xaxis: axis(xName, xType, logX),
    yaxis: axis(yName, yType, logY),
  } as Partial<Layout>;
};
