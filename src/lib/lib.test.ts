import { describe, expect, it } from "vitest";
import type { Axes, DataFile } from "../types";
import { buildTraces, countHiddenByLog, countNonNumeric } from "./chart";
import { buildColumns, mergeRows, resolveAxes, suggestAxes } from "./columns";
import { decodeText, parseCsv, parseCsvBuffer } from "./csv";
import { parseCsvFile } from "./parseCsvFile";
import { SAMPLE_FILES } from "./sampleFiles";
import { buildPivot, filterRows, MAX_SERIES, pivotToCsv, pivotToTsv, relabelFilters } from "./pivot";

const file = (id: number, name: string, csv: string): DataFile => {
  const { fields, rows } = parseCsv(csv);
  return { id, name, label: name, fields, rows };
};
const load = (...files: DataFile[]) => ({ files, rows: mergeRows(files), columns: buildColumns(files) });
const axes = (x: string, y: string, series = ""): Axes => ({ x, y, series });

describe("CSV の読み込み", () => {
  it("UTF-8（BOM 付きを含む）と Shift_JIS を判別する", () => {
    const utf8 = new TextEncoder().encode("\uFEFF温度").buffer as ArrayBuffer;
    const sjis = new Uint8Array([0x89, 0xb7, 0x93, 0x78]).buffer;
    expect(decodeText(utf8)).toBe("温度");
    expect(decodeText(sjis)).toBe("温度");
  });

  it("型を変換し、空セルは null、日時は元の文字のまま扱う", () => {
    const { rows } = parseCsv("a,b,c,d\n1.5,,2025-01-02T10:00:00+09:00,2025-13-01T00:00:00Z\n");
    expect(rows).toEqual([{ a: 1.5, b: null, c: "2025-01-02T10:00:00+09:00", d: "2025-13-01T00:00:00Z" }]);
  });

  it("指数表記は数値にし、桁落ちする長い整数は文字のまま残す", () => {
    expect(parseCsv("a,b,c\n-1.2e-12,+5,12345678901234567890\n").rows).toEqual([
      { a: -1.2e-12, b: 5, c: "12345678901234567890" },
    ]);
  });

  it("空の列名と、アプリが付与する列との衝突を改名する", () => {
    expect(parseCsv("label,,v\na,b,1\n").fields).toEqual(["label_csv", "列2", "v"]);
  });

  it("列数の過不足を1件にまとめて知らせ、1列の CSV では警告しない", () => {
    expect(parseCsv("a,b\n1\n2\n3,4\n").warnings).toEqual(["列が足りない行があります（2件、最初はデータ1行目）"]);
    expect(parseCsv("a\n1\n2\n").warnings).toEqual([]);
  });

  it("不正な行が多くても、警告の集計が短時間で終わる", () => {
    const csv = "a,b\n" + "1\n".repeat(50_000);
    const started = performance.now();
    const { warnings } = parseCsv(csv);
    expect(warnings).toEqual(["列が足りない行があります（50000件、最初はデータ1行目）"]);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("バイト列から解析でき、Worker のない環境ではファイルを主スレッドで解析する", async () => {
    const bytes = new TextEncoder().encode("x,y\n1,2\n");
    expect(parseCsvBuffer(bytes.buffer).rows).toEqual([{ x: 1, y: 2 }]);
    const file = new File([bytes], "a.csv", { type: "text/csv" });
    const { fields, rows } = await parseCsvFile(file);
    expect(fields).toEqual(["x", "y"]);
    expect(rows).toEqual([{ x: 1, y: 2 }]);
  });
});

describe("列と軸", () => {
  it("x/X と category/C を同じ列とみなし、id/Id は区別する", () => {
    const { columns } = load(file(1, "a", "category,x,id\nA,1,1"), file(2, "b", "X,C,Id\n2,B,9"));
    expect([...columns.keys()]).toEqual(["category", "x", "id", "Id", "label", "id_file"]);
    expect(columns.get("x")?.sources).toEqual(["x", "X"]);
  });

  it("JavaScript の組み込みと同じ名前の列も普通に扱う", () => {
    const { rows, columns } = load(file(1, "a", "constructor,y\n1,2"), file(2, "b", "x,y\n3,4"));
    expect(columns.get("constructor")?.display).toBe("constructor");
    expect(buildPivot(rows, axes("constructor", "y"), columns, "last").rows).toEqual([{ x: 1, cells: [2] }]);
  });

  it("日時の列があれば X に、数値を Y に選ぶ", () => {
    const { rows, columns } = load(file(1, "a", "日時,温度,湿度\n2025/1/2 10:00,20,50"));
    expect(suggestAxes(rows, columns, 1)).toEqual(axes("日時", "温度"));
  });

  it("列名が違うファイルを重ねても、分類列がなければファイルごとに分ける", () => {
    const { rows, columns } = load(file(1, "a", "x,y\n1,2"), file(2, "b", "x,y\n1,3"));
    expect(suggestAxes(rows, columns, 2)).toEqual(axes("x", "y", "label"));
  });

  it("描画されない行にしか値がない分類列は、系列に選ばない", () => {
    const { rows, columns } = load(file(1, "a", "p,q,種類\n1,2,A\n1,2,B"), file(2, "b", "x,y,C\n1,2,M\n2,3,N"));
    expect(suggestAxes(rows, columns, 2)).toEqual(axes("x", "y", "category"));
  });

  it("X と共通の行がない列は Y に選ばない", () => {
    const { rows, columns } = load(file(1, "a", "t,v\n1,2"), file(2, "b", "温度,y\n1,2"));
    expect(suggestAxes(rows, columns, 2)).toMatchObject({ x: "t", y: "v" });
  });

  it("サンプルデータは、都市ごとの気温の推移として表示される", () => {
    const { rows, columns } = load(...SAMPLE_FILES);
    const suggested = suggestAxes(rows, columns, SAMPLE_FILES.length);
    expect(suggested).toEqual(axes("年月", "平均気温（℃）", "label"));
    const pivot = buildPivot(rows, suggested, columns, "last");
    expect(pivot.rows).toHaveLength(60);
    expect(pivot.rows.every(({ cells }) => cells.length === 5 && cells.every((cell) => typeof cell === "number"))).toBe(true);
  });

  it("消えた列の選択は自動選択に戻し、「分けない」は保つ", () => {
    const { columns } = load(file(1, "a", "x,y\n1,2"));
    expect(resolveAxes({ x: "消えた列", series: "" }, axes("x", "y", "label"), columns)).toEqual(axes("x", "y"));
  });
});

describe("ピボット", () => {
  it("負数と小数を含む X を数値順に並べる", () => {
    const { rows, columns } = load(file(1, "a", "x,y\n5,1\n-5,2\n0,3\n2.5,4\n10,5"));
    expect(buildPivot(rows, axes("x", "y"), columns, "last").rows.map((row) => row.x)).toEqual([-5, 0, 2.5, 5, 10]);
  });

  it("日付は時系列に、それ以外の文字は出現順に並べる", () => {
    const dates = load(file(1, "a", "d,y\n2025/10/1,1\n2025/9/1,2"));
    expect(buildPivot(dates.rows, axes("d", "y"), dates.columns, "last").rows.map((row) => row.x)).toEqual(["2025/9/1", "2025/10/1"]);
    const names = load(file(1, "a", "d,y\nb,1\na,2"));
    expect(buildPivot(names.rows, axes("d", "y"), names.columns, "last").rows.map((row) => row.x)).toEqual(["b", "a"]);
  });

  it("日付だけの値と時刻つきの値が混ざっても時系列に並べる", () => {
    const { rows, columns } = load(file(1, "a", "d,y\n2025-01-05 01:00,1\n2025-01-05,2\n2025/1/4 9:30,3"));
    expect(buildPivot(rows, axes("d", "y"), columns, "last").rows.map((row) => row.x)).toEqual([
      "2025/1/4 9:30",
      "2025-01-05",
      "2025-01-05 01:00",
    ]);
  });

  it.each([["last", 6], ["mean", 3], ["sum", 9], ["min", 1], ["max", 6], ["count", 3]] as const)(
    "重複した値を %s で集計し、重複数を数える",
    (method, expected) => {
      const { rows, columns } = load(file(1, "a", "x,y\n1,1\n1,2\n1,6\n2,5"));
      const pivot = buildPivot(rows, axes("x", "y"), columns, method);
      expect(pivot.rows[0].cells).toEqual([expected]);
      expect(pivot.collisions).toBe(1);
    }
  );

  it("X 列を持たないファイルの行を「undefined」として混ぜない", () => {
    const { rows, columns } = load(file(1, "a", "x,y\n1,2"), file(2, "b", "t,v\n9,9"));
    expect(buildPivot(rows, axes("x", "y"), columns, "last").rows).toEqual([{ x: 1, cells: [2] }]);
  });

  it("1列で複数の値を選んで絞り込み、存在しない列の条件は無視する", () => {
    const { rows, columns } = load(file(1, "a", "c,y\nA,1\nB,2\nC,3\n,4"));
    expect(filterRows(rows, { c: ["A", "C"], 消えた列: ["1"] }, columns).map((row) => row.y)).toEqual([1, 3]);
    expect(filterRows(rows, { c: ["（空）"] }, columns).map((row) => row.y)).toEqual([4]);
    expect(filterRows(rows, { c: [] }, columns)).toHaveLength(4);
  });

  it("系列を自然順に並べ、「（空）」は最後に置く", () => {
    const { rows, columns } = load(file(1, "a", "x,y,s\n1,1,\n1,2,V10\n1,3,V2"));
    expect(buildPivot(rows, axes("x", "y", "s"), columns, "last").seriesNames).toEqual(["V2", "V10", "（空）"]);
  });

  it("系列が上限を超えたら表を作らず、種類数だけを返す", () => {
    const build = (count: number) => {
      const lines = Array.from({ length: count }, (_, i) => `${i},1,s${i}`);
      const { rows, columns } = load(file(1, "a", `x,y,s\n${lines.join("\n")}`));
      return buildPivot(rows, axes("x", "y", "s"), columns, "last");
    };
    expect(build(MAX_SERIES).rows).toHaveLength(MAX_SERIES);
    expect(build(MAX_SERIES + 5)).toMatchObject({ seriesCount: MAX_SERIES + 5, seriesNames: [], rows: [] });
  });

  it("ラベルを変えると、ラベルでの絞り込みも追従する", () => {
    const files = [file(1, "a", "x,y\n1,2"), file(2, "b", "x,y\n1,3")];
    expect(relabelFilters({ label: ["a"], x: ["1"] }, files, 1, "新")).toEqual({ label: ["新"], x: ["1"] });
    expect(relabelFilters({ label: ["b"] }, files, 1, "新")).toEqual({ label: ["b"] });
    expect(relabelFilters({ label: ["a", "b"] }, files, 1, "b")).toEqual({ label: ["b"] });
    const sameLabel = files.map((item) => ({ ...item, label: "同じ" }));
    expect(relabelFilters({ label: ["同じ"] }, sameLabel, 1, "新")).toEqual({ label: ["同じ", "新"] });
  });

  it("区切り文字を含む値を引用符で囲んで書き出す", () => {
    const { rows, columns } = load(file(1, "a", 'c,y\n"A,""1""",1'));
    const pivot = buildPivot(rows, axes("c", "y"), columns, "last");
    expect(pivotToCsv(pivot)).toBe('\uFEFFc,y\r\n"A,""1""",1');
    expect(pivotToTsv(pivot)).toBe('c\ty\n"A,""1"""\t1');
  });
});

describe("グラフ", () => {
  const { rows, columns } = load(file(1, "a", "x,y,s\n1,1,A\n2,,A\n3,3,A\n2,-5,B"));
  const pivot = buildPivot(rows, axes("x", "y", "s"), columns, "last");
  const lineOptions = { chartType: "line" as const, allSeries: ["A", "B"], logX: false, logY: false };

  it("行がない X は飛ばし、空の値では線を切る", () => {
    const traces = buildTraces(pivot, lineOptions);
    expect(traces[0]).toMatchObject({ x: [1, 2, 3], y: [1, null, 3] });
    expect(traces[1]).toMatchObject({ x: [2], y: [-5] });
  });

  it("絞り込んでも系列の色が変わらない", () => {
    const onlyB = buildPivot(filterRows(rows, { s: ["B"] }, columns), axes("x", "y", "s"), columns, "last");
    const color = (trace: object) => (trace as { line: { color: string } }).line.color;
    expect(color(buildTraces(onlyB, lineOptions)[0])).toBe(color(buildTraces(pivot, lineOptions)[1]));
  });

  it("数値の列に文字が少し混ざっても数値軸で描き、描けない点を数える", () => {
    const mixed = load(file(1, "a", "x,y\n3,1\n1,2\n2,N/A\n-,4\n4,5"));
    const mixedPivot = buildPivot(mixed.rows, axes("x", "y"), mixed.columns, "last");
    expect(buildTraces(mixedPivot, lineOptions)[0]).toMatchObject({ x: [1, 2, 3, 4], y: [2, null, 1, 5] });
    expect(countNonNumeric(mixedPivot)).toBe(2);
  });

  it("点が多い折れ線では点の印を省く", () => {
    const many = load(file(1, "a", `x,y\n${Array.from({ length: 5001 }, (_, i) => `${i},1`).join("\n")}`));
    const big = buildPivot(many.rows, axes("x", "y"), many.columns, "last");
    const options = { ...lineOptions, chartType: "line-markers" as const };
    expect(buildTraces(big, options)[0]).toMatchObject({ mode: "lines" });
    expect(buildTraces(pivot, options)[0]).toMatchObject({ mode: "lines+markers" });
  });

  it("対数目盛で描けない点は線を切り、その数を数える", () => {
    expect(buildTraces(pivot, { ...lineOptions, logY: true })[1]).toMatchObject({ x: [2], y: [null] });
    expect(countHiddenByLog(pivot, false, true)).toBe(1);
    expect(countHiddenByLog(pivot, true, false)).toBe(0);
  });
});
