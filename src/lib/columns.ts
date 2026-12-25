import type { AxisChoice, Axes, CellValue, Column, CsvRow, DataFile } from "../types";

export const FILE_ID_KEY = "id_file";
export const LABEL_KEY = "label";
/** 取り込み時にアプリが付与する列 */
export const INTERNAL_KEYS: ReadonlySet<string> = new Set([FILE_ID_KEY, LABEL_KEY]);

/** 大文字・小文字を区別せず同じ列とみなす列名（小文字で指定） */
const CASE_INSENSITIVE_KEYS = new Set(["x", "y"]);
/** 同じ列とみなす別名のグループ。先頭が代表名 */
const ALIAS_GROUPS = [["category", "C"]];

const ALIASES = new Map(ALIAS_GROUPS.flatMap((group) => group.map((name) => [name, group[0]])));
const INTERNAL_DISPLAY = new Map([
  [FILE_ID_KEY, "ファイルID"],
  [LABEL_KEY, "ファイルのラベル"],
]);
const EMPTY_TEXT = "（空）";
const MAX_AUTO_SERIES = 30;

export const toCanonicalKey = (name: string): string => {
  const alias = ALIASES.get(name);
  if (alias) return alias;
  const lower = name.toLowerCase();
  return CASE_INSENSITIVE_KEYS.has(lower) ? lower : name;
};

export const buildColumns = (files: DataFile[]): Map<string, Column> => {
  const columns = new Map<string, Column>();
  const names = files.flatMap((file) => file.fields);
  if (files.length) names.push(LABEL_KEY, FILE_ID_KEY);
  for (const name of names) {
    const key = toCanonicalKey(name);
    const column = columns.get(key);
    if (!column) {
      columns.set(key, { key, display: INTERNAL_DISPLAY.get(name) ?? name, sources: [name] });
    } else if (!column.sources.includes(name)) {
      column.sources.push(name);
      if (name.length === 1 && name === name.toUpperCase()) column.display = name;
    }
  }
  return columns;
};

export const mergeRows = (files: DataFile[]): CsvRow[] =>
  files.flatMap((file) =>
    file.rows.map((row) => ({ ...row, [FILE_ID_KEY]: file.id, [LABEL_KEY]: file.label }))
  );

/** undefined は、その行のファイルに列自体がないことを表す */
export const getCell = (row: CsvRow, column: Column | undefined): CellValue | undefined => {
  if (!column) return undefined;
  let result: CellValue | undefined;
  for (const source of column.sources) {
    // 「constructor」のような列名で、継承されたプロパティを拾わないようにする
    const value = Object.hasOwn(row, source) ? row[source] : undefined;
    if (value !== undefined && value !== null) return value;
    if (value === null) result = null;
  }
  return result;
};

export const cellText = (value: CellValue | undefined): string =>
  value === undefined || value === null || value === "" ? EMPTY_TEXT : String(value);

const hasValue = (row: CsvRow, column: Column | undefined) => (getCell(row, column) ?? null) !== null;

const DATE_PATTERN = /^\d{4}([-/])\d{1,2}\1\d{1,2}([T ]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

export const isDateText = (value: unknown): value is string =>
  typeof value === "string" && DATE_PATTERN.test(value);

/** 「/」区切りや桁の省略をそろえる。この形なら文字列のまま時系列に比べられる */
export const normalizeDateText = (text: string): string =>
  text
    .replace(/\//g, "-")
    .replace("T", " ")
    .replace(/\d+/g, (digits) => digits.padStart(2, "0"));

/** 測定データの「N/A」のような少数の文字は無視して、数値の列とみなす */
export const isMostlyNumeric = (values: unknown[]): boolean =>
  values.filter((value) => typeof value === "number").length * 2 > values.length;

const textCollator = new Intl.Collator("ja", { numeric: true });
/** 自然順。「（空）」は最後に置き、増減しても他の系列の色に影響しないようにする */
export const compareText = (a: string, b: string): number =>
  Number(a === EMPTY_TEXT) - Number(b === EMPTY_TEXT) || textCollator.compare(a, b);

export const uniqueTexts = (rows: CsvRow[], column: Column | undefined): string[] =>
  [...new Set(rows.map((row) => cellText(getCell(row, column))))].sort(compareText);

const firstValue = (rows: CsvRow[], column: Column): CellValue => {
  for (const row of rows) {
    const value = getCell(row, column);
    if (value !== undefined && value !== null) return value;
  }
  return null;
};

/** データの型から、最初に表示して意味のある軸を選ぶ */
export const suggestAxes = (
  rows: CsvRow[],
  columns: Map<string, Column>,
  fileCount: number
): Axes => {
  const numeric: string[] = [];
  const dates: string[] = [];
  const categories: string[] = [];
  for (const column of columns.values()) {
    if (INTERNAL_KEYS.has(column.key)) continue;
    const sample = firstValue(rows, column);
    if (typeof sample === "number") numeric.push(column.key);
    else if (isDateText(sample)) dates.push(column.key);
    else if (sample !== null) categories.push(column.key);
  }

  const namedX = numeric.includes("x") ? "x" : undefined;
  const fallbackX = numeric.length > 1 ? numeric.find((key) => key !== "y") : categories[0];
  const x = namedX ?? dates[0] ?? fallbackX ?? numeric[0] ?? "";
  // 列構成の違うファイルが混ざっていても成り立つよう、以降は X の値がある行だけで判断する
  const rowsWithX = rows.filter((row) => hasValue(row, columns.get(x)));
  const yCandidates = numeric
    .filter((key) => key !== x)
    .sort((a, b) => Number(b === "y") - Number(a === "y"));
  const y = yCandidates.find((key) => rowsWithX.some((row) => hasValue(row, columns.get(key)))) ?? numeric[0] ?? "";
  const plotted = rowsWithX.filter((row) => hasValue(row, columns.get(y)));
  const series = categories.find((key) => {
    if (key === x) return false;
    const count = uniqueTexts(plotted, columns.get(key)).length;
    return count > 1 && count <= MAX_AUTO_SERIES;
  });
  return { x, y, series: series ?? (fileCount > 1 ? LABEL_KEY : "") };
};

/** ユーザーの選択のうち、いまのデータに存在するものだけを採用する */
export const resolveAxes = (
  choice: AxisChoice,
  suggested: Axes,
  columns: Map<string, Column>
): Axes => {
  const pick = (chosen: string | undefined, fallback: string) =>
    chosen !== undefined && columns.has(chosen) ? chosen : fallback;
  return {
    x: pick(choice.x, suggested.x),
    y: pick(choice.y, suggested.y),
    series: choice.series === "" ? "" : pick(choice.series, suggested.series),
  };
};
