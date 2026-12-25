import type { Aggregation, Axes, CellValue, Column, ColumnFilters, CsvRow, DataFile, Pivot, PivotRow } from "../types";
import { cellText, compareText, getCell, isDateText, isMostlyNumeric, LABEL_KEY, normalizeDateText } from "./columns";

/** 表は X の数 × 系列数の大きさになるため、時刻のような列を系列に選ぶとメモリを使い切る */
export const MAX_SERIES = 200;

export const filterRows = (
  rows: CsvRow[],
  filters: ColumnFilters,
  columns: Map<string, Column>
): CsvRow[] => {
  const active = Object.entries(filters)
    .filter(([key, values]) => values.length > 0 && columns.has(key))
    .map(([key, values]) => ({ column: columns.get(key), values: new Set(values) }));
  if (!active.length) return rows;
  return rows.filter((row) =>
    active.every(({ column, values }) => values.has(cellText(getCell(row, column))))
  );
};

/** ファイルのラベルを変えたとき、ラベルでの絞り込みも新しい名前に合わせる */
export const relabelFilters = (filters: ColumnFilters, files: DataFile[], id: number, label: string): ColumnFilters => {
  const selected = filters[LABEL_KEY];
  const target = files.find((file) => file.id === id);
  if (!selected || !target) return filters;
  const oldText = cellText(target.label);
  if (!selected.includes(oldText)) return filters;
  // 同じラベルのファイルがほかにもあれば、そちらの選択は残す
  const isShared = files.some((file) => file.id !== id && cellText(file.label) === oldText);
  const kept = isShared ? selected : selected.filter((value) => value !== oldText);
  return { ...filters, [LABEL_KEY]: [...new Set([...kept, cellText(label)])] };
};

const aggregate = (values: CellValue[], method: Aggregation): CellValue => {
  if (method === "last") return values[values.length - 1];
  if (method === "count") return values.filter((value) => value !== null).length;
  const numbers = values.filter((value) => typeof value === "number");
  if (!numbers.length) return null;
  switch (method) {
    case "min":
      return numbers.reduce((a, b) => Math.min(a, b));
    case "max":
      return numbers.reduce((a, b) => Math.max(a, b));
    default: {
      const sum = numbers.reduce((a, b) => a + b, 0);
      return method === "sum" ? sum : sum / numbers.length;
    }
  }
};

/** 数値と日時は昇順にする（数値の中の文字は最後）。それ以外は CSV に現れた順を保つ */
const sortByX = (rows: PivotRow[]): PivotRow[] => {
  const sortBy = (toKey: (x: CellValue) => number | string) =>
    rows
      .map((row) => ({ row, key: toKey(row.x) }))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
      .map(({ row }) => row);
  if (isMostlyNumeric(rows.map(({ x }) => x))) return sortBy((x) => (typeof x === "number" ? x : Infinity));
  if (rows.every(({ x }) => isDateText(x))) return sortBy((x) => normalizeDateText(String(x)));
  return rows;
};

export const buildPivot = (
  rows: CsvRow[],
  axes: Axes,
  columns: Map<string, Column>,
  aggregation: Aggregation
): Pivot => {
  const xColumn = columns.get(axes.x);
  const yColumn = columns.get(axes.y);
  const seriesColumn = columns.get(axes.series);
  const empty: Pivot = { xName: xColumn?.display ?? "", seriesNames: [], seriesCount: 0, rows: [], collisions: 0 };
  if (!xColumn || !yColumn) return empty;

  const seriesIndex = new Map<string, number>();
  const groups = new Map<string, { x: CellValue; cells: CellValue[][] }>();
  for (const row of rows) {
    const x = getCell(row, xColumn);
    const y = getCell(row, yColumn);
    // 列構成の違うファイルを混ぜたとき、X や Y の列を持たない行は描けない
    if (x === undefined || x === null || y === undefined) continue;

    const name = seriesColumn ? cellText(getCell(row, seriesColumn)) : yColumn.display;
    if (!seriesIndex.has(name)) seriesIndex.set(name, seriesIndex.size);
    // 上限を超えたら表は作らず、案内に使う種類数だけ数える
    if (seriesIndex.size > MAX_SERIES) continue;
    const index = seriesIndex.get(name)!;

    const xKey = String(x);
    let group = groups.get(xKey);
    if (!group) groups.set(xKey, (group = { x, cells: [] }));
    (group.cells[index] ??= []).push(y);
  }

  const seriesCount = seriesIndex.size;
  if (seriesCount > MAX_SERIES) return { ...empty, seriesCount };

  const order = seriesColumn ? [...seriesIndex.keys()].sort(compareText) : [...seriesIndex.keys()];
  let collisions = 0;
  const pivotRows = [...groups.values()].map(({ x, cells }) => ({
    x,
    cells: order.map((name) => {
      const values = cells[seriesIndex.get(name)!];
      if (!values) return undefined;
      if (values.length > 1) collisions += 1;
      return aggregate(values, aggregation);
    }),
  }));
  return { ...empty, seriesNames: order, seriesCount, rows: sortByX(pivotRows), collisions };
};

const toTable = (pivot: Pivot): (CellValue | undefined)[][] => [
  [pivot.xName, ...pivot.seriesNames],
  ...pivot.rows.map((row) => [row.x, ...row.cells]),
];

const serialize = (pivot: Pivot, delimiter: string, newline: string): string => {
  const needsQuote = new RegExp(`["\\r\\n${delimiter}]`);
  return toTable(pivot)
    .map((cells) =>
      cells
        .map((cell) => {
          const text = String(cell ?? "");
          return needsQuote.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(delimiter)
    )
    .join(newline);
};

export const pivotToTsv = (pivot: Pivot) => serialize(pivot, "\t", "\n");
/** Excel が UTF-8 と認識できるよう BOM を付ける */
export const pivotToCsv = (pivot: Pivot) => `\uFEFF${serialize(pivot, ",", "\r\n")}`;
