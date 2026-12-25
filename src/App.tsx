import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { ChartSpline, Check, Copy, Download, Menu, Table, Upload } from "lucide-react";
import { FileList } from "./components/FileList";
import { FilterPanel } from "./components/FilterPanel";
import { Notices } from "./components/Notices";
import { PivotTable } from "./components/PivotTable";
import { PlotToolbar, type PlotSettings } from "./components/PlotToolbar";
import { Sidebar } from "./components/Sidebar";
import { Button, IconButton, Toggle } from "./components/ui";
import { useDataFiles } from "./hooks/useDataFiles";
import { useFileDrop } from "./hooks/useFileDrop";
import { countHiddenByLog, countNonNumeric, isNumericX, isNumericY, omitsMarkers } from "./lib/chart";
import { buildColumns, mergeRows, resolveAxes, suggestAxes, uniqueTexts } from "./lib/columns";
import { buildPivot, filterRows, MAX_SERIES, pivotToCsv, pivotToTsv, relabelFilters } from "./lib/pivot";
import type { AxisChoice, ColumnFilters } from "./types";

// Plotly は大きいので、画面の表示を待たせないよう分けて読み込む
const ChartView = lazy(() =>
  import("./components/ChartView").catch(() => ({
    default: () => (
      <Message
        title="グラフを読み込めませんでした"
        text="通信状況を確認して、ページを再読み込みしてください。読み込んだデータは消えるので、必要なら先に集計表をCSVで保存してください。"
      />
    ),
  }))
);

const DEFAULT_SETTINGS: PlotSettings = {
  chartType: "line-markers",
  aggregation: "last",
  logX: false,
  logY: false,
};

const downloadCsv = (text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "drop2graph.csv";
  link.click();
  URL.revokeObjectURL(url);
};

const Message = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="section-paper flex h-full items-center justify-center p-6">
    <div className="max-w-md bg-paper p-6">
      <p className="text-xl font-bold">{title}</p>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </div>
  </div>
);

const App = () => {
  const data = useDataFiles();
  const { files, isSample, addNotice } = data;
  const [filters, setFilters] = useState<ColumnFilters>({});
  const [axisChoice, setAxisChoice] = useState<AxisChoice>({});
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [isCopied, setIsCopied] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);

  const rows = useMemo(() => mergeRows(files), [files]);
  const columns = useMemo(() => buildColumns(files), [files]);
  const suggested = useMemo(() => suggestAxes(rows, columns, files.length), [rows, columns, files.length]);
  const axes = useMemo(() => resolveAxes(axisChoice, suggested, columns), [axisChoice, suggested, columns]);
  const filteredRows = useMemo(() => filterRows(rows, filters, columns), [rows, filters, columns]);
  const pivot = useMemo(
    () => buildPivot(filteredRows, axes, columns, settings.aggregation),
    [filteredRows, axes, columns, settings.aggregation]
  );
  const allSeries = useMemo(
    () => (axes.series ? uniqueTexts(rows, columns.get(axes.series)) : []),
    [rows, columns, axes.series]
  );

  const canLogX = useMemo(() => isNumericX(pivot), [pivot]);
  const canLogY = useMemo(() => isNumericY(pivot), [pivot]);
  const logX = settings.logX && canLogX;
  const logY = settings.logY && canLogY;
  const hiddenByLog = useMemo(() => countHiddenByLog(pivot, logX, logY), [pivot, logX, logY]);
  const nonNumeric = useMemo(() => countNonNumeric(pivot), [pivot]);
  const markersOmitted = useMemo(() => omitsMarkers(pivot, settings.chartType), [pivot, settings.chartType]);
  const hasPivot = pivot.rows.length > 0;

  const resetView = () => {
    setFilters({});
    setAxisChoice({});
    setSettings(DEFAULT_SETTINGS);
  };

  const renameFile = (id: number, label: string) => {
    setFilters((prev) => relabelFilters(prev, files, id, label));
    data.renameFile(id, label);
  };

  const importFiles = async (selected: File[]) => {
    if (!selected.length) return;
    const startsFresh = isSample || files.length === 0;
    const added = await data.importFiles(selected);
    if (!added) return;
    setIsSidebarOpen(false);
    if (startsFresh) {
      resetView();
    } else {
      // 列が増えて自動選択の結果が変わっても、見ているグラフの軸は動かさない
      setAxisChoice((prev) => ({ x: axes.x, y: axes.y, ...prev }));
    }
  };
  const isDragging = useFileDrop(importFiles);

  const closeSidebar = useCallback(() => {
    setIsSidebarOpen(false);
    menuRef.current?.focus();
  }, []);

  const copyTable = async () => {
    try {
      await navigator.clipboard.writeText(pivotToTsv(pivot));
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      addNotice({ tone: "error", text: "コピーできませんでした。ブラウザのクリップボード許可を確認するか、CSVで保存してください。" });
    }
  };

  const openFilePicker = () => fileInputRef.current?.click();

  const renderSheet = () => {
    if (!files.length)
      return (
        <Message title="CSVをここにドロップ" text="列の種類を見て、軸を自動で選びます。複数のファイルもまとめて重ねられます。">
          <Button variant="primary" onClick={openFilePicker}>
            <Upload className="size-4" />
            CSVを選ぶ
          </Button>
          <Button
            onClick={() => {
              resetView();
              data.showSample();
            }}
          >
            サンプルを表示
          </Button>
        </Message>
      );
    if (!filteredRows.length)
      return (
        <Message title="条件に合う行がありません" text="絞り込みの組み合わせを見直してください。">
          <Button onClick={() => setFilters({})}>絞り込みをすべて解除</Button>
        </Message>
      );
    if (pivot.seriesCount > MAX_SERIES)
      return (
        <Message
          title="系列が多すぎて表示できません"
          text={`「${columns.get(axes.series)?.display}」には${pivot.seriesCount.toLocaleString()}種類の値があります。表示できるのは${MAX_SERIES}種類までです。別の列で分けるか、絞り込みで種類を減らしてください。`}
        >
          <Button onClick={() => setAxisChoice((prev) => ({ ...prev, series: "" }))}>系列を分けずに表示</Button>
        </Message>
      );
    if (!hasPivot)
      return <Message title="この軸では表示できません" text="X軸とY軸の両方に値がある行がありません。別の列を選んでください。" />;
    if (view === "table") return <PivotTable key={`${axes.x}/${axes.y}/${axes.series}`} pivot={pivot} />;
    return (
      <Suspense fallback={<div className="section-paper h-full" aria-busy="true" />}>
        <ChartView
          pivot={pivot}
          allSeries={allSeries}
          yName={columns.get(axes.y)?.display ?? ""}
          chartType={settings.chartType}
          logX={logX}
          logY={logY}
        />
      </Suspense>
    );
  };

  return (
    <div className="flex h-dvh">
      <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar}>
        <div className="px-4 pb-3">
          <Button variant="primary" className="w-full" onClick={openFilePicker}>
            <Upload className="size-4" />
            CSVを選ぶ
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            multiple
            hidden
            onChange={(event) => {
              importFiles([...(event.target.files ?? [])]);
              // 同じファイルをもう一度選んでも change が発火するようにする
              event.target.value = "";
            }}
          />
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4">
          {files.length > 0 && (
            <>
              <FileList files={files} isSample={isSample} onRename={renameFile} onRemove={data.removeFiles} />
              <FilterPanel rows={rows} columns={columns} filters={filters} onChange={setFilters} />
            </>
          )}
        </div>
        <p className="border-t border-rule px-4 py-3 text-xs text-ink-soft">
          データはこのブラウザの中だけで処理されます。
        </p>
      </Sidebar>

      <main className="flex min-w-0 flex-1 flex-col gap-3 p-3 md:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <IconButton
            ref={menuRef}
            label="データを開く"
            className="md:hidden"
            aria-expanded={isSidebarOpen}
            onClick={() => setIsSidebarOpen(true)}
          >
            <Menu className="size-5" />
          </IconButton>
          <div role="group" aria-label="表示の切り替え" className="flex gap-1">
            <Toggle pressed={view === "chart"} onClick={() => setView("chart")}>
              <ChartSpline className="size-4" />
              グラフ
            </Toggle>
            <Toggle pressed={view === "table"} onClick={() => setView("table")}>
              <Table className="size-4" />表
            </Toggle>
          </div>
          <div className="ml-auto flex gap-1">
            <Button aria-label="表をコピー" disabled={!hasPivot} onClick={copyTable}>
              {isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
              <span className="max-sm:hidden">{isCopied ? "コピーしました" : "表をコピー"}</span>
            </Button>
            <Button aria-label="CSVで保存" disabled={!hasPivot} onClick={() => downloadCsv(pivotToCsv(pivot))}>
              <Download className="size-4" />
              <span className="max-sm:hidden">CSVで保存</span>
            </Button>
          </div>
        </div>

        {files.length > 0 && (
          <PlotToolbar
            columns={columns}
            axes={axes}
            onAxesChange={(choice) => setAxisChoice((prev) => ({ ...prev, ...choice }))}
            settings={settings}
            onSettingsChange={setSettings}
            canLogX={canLogX}
            canLogY={canLogY}
          />
        )}

        <Notices notices={data.notices} onDismiss={data.dismissNotice} />

        <div className="min-h-0 flex-1 border border-edge bg-paper">{renderSheet()}</div>

        {files.length > 0 && (
          <p className="text-xs text-ink-soft tabular-nums">
            {filteredRows.length === rows.length
              ? `${rows.length.toLocaleString()}行が対象です。`
              : `${rows.length.toLocaleString()}行のうち${filteredRows.length.toLocaleString()}行が対象です。`}
            {pivot.collisions > 0 &&
              `同じXに複数の値がある箇所が${pivot.collisions.toLocaleString()}か所あり、上の設定でまとめています。`}
            {view === "chart" &&
              hiddenByLog > 0 &&
              `0以下の${hiddenByLog.toLocaleString()}点は対数目盛では表示できません。`}
            {view === "chart" &&
              nonNumeric > 0 &&
              `数値でない${nonNumeric.toLocaleString()}点はグラフに表示していません。`}
            {view === "chart" && markersOmitted && "点が多いため、線だけで描いています。"}
          </p>
        )}
      </main>

      {isDragging && (
        <div className="section-paper pointer-events-none fixed inset-0 z-50 flex items-center justify-center border-4 border-accent opacity-95">
          <p className="bg-paper px-6 py-4 text-2xl font-bold text-accent">ドロップして読み込む</p>
        </div>
      )}
    </div>
  );
};

export default App;
