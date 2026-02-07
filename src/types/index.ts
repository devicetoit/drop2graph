export type CsvRow = Record<string, string | number | boolean | null>;
export type ColumnFiltersState = Record<string, string | number>;
export type CanonicalHeaderGroup = { originals: string[]; display: string };

export interface AppState {
  fileNames: string[];
  fileLabels: string[];
  mergedData: CsvRow[];
  nextFileId: number;
  columnFilters: ColumnFiltersState;
  xAxisKey: string;
  yAxisKey: string;
  legendKey: string;
  parseErrorMessages: string[];
  activeTab: "chart" | "table";
}

export type ChartType = "scatter" | "line" | "bar";

export interface ChartConfig {
  type: ChartType;
  xAxisKey: string;
  yAxisKey: string;
  legendKey: string;
}
