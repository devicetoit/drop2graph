import Papa from "papaparse";
import type { CellValue, CsvRow } from "../types";
import { INTERNAL_KEYS } from "./columns";

export interface ParsedCsv {
  fields: string[];
  rows: CsvRow[];
  warnings: string[];
}

/** UTF-8 / UTF-16 / Shift_JIS（Excel の既定）を判別して文字列にする */
export const decodeText = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(buffer);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(buffer);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("shift_jis").decode(buffer);
  }
};

const normalizeHeader = (header: string, index: number): string => {
  const name = header.trim();
  if (!name) return `列${index + 1}`;
  // アプリが付与する列と衝突する名前は、元データを失わないよう改名する
  return INTERNAL_KEYS.has(name) ? `${name}_csv` : name;
};

const NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** 日時は時差で値がずれないよう、変換せず元の文字のまま残す */
const toCellValue = (raw: string | undefined): CellValue => {
  const text = raw?.trim() ?? "";
  if (!text) return null;
  if (/^true$/i.test(text)) return true;
  if (/^false$/i.test(text)) return false;
  if (NUMBER_PATTERN.test(text)) {
    const value = Number(text);
    // 桁の大きい ID などは、数値にすると下の桁が失われる
    if (Math.abs(value) <= Number.MAX_SAFE_INTEGER || /[.e]/i.test(text)) return value;
  }
  return text;
};

const WARNING_TEXT: Record<string, string> = {
  TooFewFields: "列が足りない行があります",
  TooManyFields: "列が多すぎる行があり、余分な値を無視しました",
};

/** エラーはコードごとに件数と最初の行だけを数える（不正な行が多くても線形時間で済む） */
export const summarizeErrors = (errors: Papa.ParseError[]): string[] => {
  const byCode = new Map<string, { count: number; firstRow: number | undefined }>();
  for (const error of errors) {
    // 1列だけの CSV では区切り文字を推定できないが、問題なく読める
    if (error.type === "Delimiter") continue;
    const entry = byCode.get(error.code);
    if (entry) entry.count += 1;
    else byCode.set(error.code, { count: 1, firstRow: error.row });
  }
  return [...byCode].map(([code, { count, firstRow }]) => {
    const text = WARNING_TEXT[code] ?? "引用符の対応が正しくない箇所があります";
    const where = firstRow === undefined ? "" : `、最初はデータ${firstRow + 1}行目`;
    return `${text}（${count}件${where}）`;
  });
};

export const parseCsv = (text: string): ParsedCsv => {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: normalizeHeader,
  });
  const fields = parsed.meta.fields ?? [];
  const rows = parsed.data.map((raw) => {
    const row: CsvRow = {};
    for (const field of fields) row[field] = toCellValue(Object.hasOwn(raw, field) ? raw[field] : undefined);
    return row;
  });
  return { fields, rows, warnings: summarizeErrors(parsed.errors) };
};

/** ファイルの中身（バイト列）から、文字コードの判別と解析までをまとめて行う */
export const parseCsvBuffer = (buffer: ArrayBuffer): ParsedCsv => parseCsv(decodeText(buffer));
