export type CellValue = string | number | boolean | null;
export type CsvRow = Record<string, CellValue>;

export interface DataFile {
  id: number;
  name: string;
  /** グラフの凡例などに使う、ユーザーが編集できる名前 */
  label: string;
  /** ヘッダーの出現順 */
  fields: string[];
  rows: CsvRow[];
}

/** 同じ列とみなす元の列名をまとめたもの */
export interface Column {
  key: string;
  display: string;
  sources: string[];
}

/** 列キー → 選択中の値。空配列またはキーなしは「すべて」 */
export type ColumnFilters = Record<string, string[]>;

export type Aggregation = "last" | "mean" | "sum" | "min" | "max" | "count";
export type ChartType = "line-markers" | "line" | "scatter" | "bar";

/** undefined は自動選択、series の "" は「分けない」 */
export interface AxisChoice {
  x?: string;
  y?: string;
  series?: string;
}

export interface Axes {
  x: string;
  y: string;
  series: string;
}

export interface PivotRow {
  x: CellValue;
  /** undefined: 該当する行がない / null: 行はあるが値が空 */
  cells: (CellValue | undefined)[];
}

export interface Pivot {
  xName: string;
  seriesNames: string[];
  /** 系列の種類数。上限を超えると seriesNames と rows は空になる */
  seriesCount: number;
  rows: PivotRow[];
  /** 同じ X・系列に複数の行があり、集計されたセルの数 */
  collisions: number;
}
