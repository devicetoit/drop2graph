import React, { useState, useEffect, useRef } from "react";
import { Sidebar } from "./components/Layout/Sidebar";
import { MainContent } from "./components/Layout/MainContent";
import { FileList } from "./components/Controls/FileList";
import { FilterPanel } from "./components/Controls/FilterPanel";
import { AxisSelector } from "./components/Controls/AxisSelector";
import { ChartView } from "./components/Visualization/ChartView";
import { DataTable } from "./components/Visualization/DataTable";
import { Button } from "./components/UI/Button";
import { useDataProcessing } from "./hooks/useDataProcessing";
import { useCanonicalHeaders } from "./hooks/useCanonicalHeaders";
import { useFiltering } from "./hooks/useFiltering";
import { usePivotTable } from "./hooks/usePivotTable";
import { Menu, BarChart3, Table as TableIcon } from "lucide-react";
import { cn } from "./lib/utils";

const DEFAULT_SIDEBAR_WIDTH = 320;
const MOBILE_BREAKPOINT = 768;

const SAMPLE_ROWS_NORTH: Record<string, string | number>[] = [
  { Timestamp: 0, Value: 20.5, Category: "Living Room", Device: "Sensor_A" },
  { Timestamp: 1, Value: 21.2, Category: "Living Room", Device: "Sensor_A" },
  { Timestamp: 2, Value: 22.8, Category: "Living Room", Device: "Sensor_A" },
  { Timestamp: 3, Value: 21.5, Category: "Living Room", Device: "Sensor_A" },
  { Timestamp: 4, Value: 20.9, Category: "Living Room", Device: "Sensor_A" },
  { Timestamp: 5, Value: 22.1, Category: "Living Room", Device: "Sensor_A" },
  { Timestamp: 0, Value: 18.2, Category: "Kitchen", Device: "Sensor_B" },
  { Timestamp: 1, Value: 19.1, Category: "Kitchen", Device: "Sensor_B" },
  { Timestamp: 2, Value: 20.5, Category: "Kitchen", Device: "Sensor_B" },
  { Timestamp: 3, Value: 19.8, Category: "Kitchen", Device: "Sensor_B" },
  { Timestamp: 4, Value: 18.5, Category: "Kitchen", Device: "Sensor_B" },
  { Timestamp: 5, Value: 19.2, Category: "Kitchen", Device: "Sensor_B" },
];

const SAMPLE_ROWS_SOUTH: Record<string, string | number>[] = [
  { Timestamp: 0, Value: 30.5, Category: "Office", Device: "Sensor_C" },
  { Timestamp: 1, Value: 31.2, Category: "Office", Device: "Sensor_C" },
  { Timestamp: 2, Value: 30.8, Category: "Office", Device: "Sensor_C" },
  { Timestamp: 3, Value: 31.5, Category: "Office", Device: "Sensor_C" },
  { Timestamp: 4, Value: 32.9, Category: "Office", Device: "Sensor_C" },
  { Timestamp: 5, Value: 33.1, Category: "Office", Device: "Sensor_C" },
  { Timestamp: 0, Value: 25.2, Category: "Bedroom", Device: "Sensor_D" },
  { Timestamp: 1, Value: 26.1, Category: "Bedroom", Device: "Sensor_D" },
  { Timestamp: 2, Value: 27.5, Category: "Bedroom", Device: "Sensor_D" },
  { Timestamp: 3, Value: 26.8, Category: "Bedroom", Device: "Sensor_D" },
  { Timestamp: 4, Value: 25.5, Category: "Bedroom", Device: "Sensor_D" },
  { Timestamp: 5, Value: 26.2, Category: "Bedroom", Device: "Sensor_D" },
];

const App = () => {
  // --- Data Processing Hooks ---
  const {
    fileNames,
    setFileNames,
    fileLabels,
    setFileLabels,
    mergedData,
    setMergedData,
    parseErrorMessages,
    setParseErrorMessages,
    importCsvFiles,
    updateFileLabel,
    clearAllData,
  } = useDataProcessing();

  // --- Canonical Headers Hook ---
  const {
    canonicalHeaderGroups,
    canonicalHeaders,
    getCellValue,
    internalColumnKeys,
  } = useCanonicalHeaders(mergedData);

  // --- Filtering Hook ---
  const { columnFilters, setColumnFilters, filteredRows } = useFiltering(
    mergedData,
    canonicalHeaderGroups
  );

  // --- UI State ---
  const [xAxisKey, setXAxisKey] = useState<string>("");
  const [yAxisKey, setYAxisKey] = useState<string>("");
  const [legendKey, setLegendKey] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"chart" | "table">("chart");
  const [copyStatus, setCopyStatus] = useState<string>("");

  // Sidebar State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [isNarrow, setIsNarrow] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const didInitRef = useRef(false);

  // --- Pivot Table ---
  const pivotTable = usePivotTable(
    filteredRows,
    xAxisKey,
    yAxisKey,
    legendKey,
    getCellValue
  );

  // --- Effects ---

  // Handle Resize
  useEffect(() => {
    const onResize = () => {
      const narrow = window.innerWidth < MOBILE_BREAKPOINT;
      setIsNarrow(narrow);
      if (narrow) setIsSidebarOpen(false);
      else setIsSidebarOpen(true);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Initial Sample Data
  useEffect(() => {
    if (didInitRef.current) return;
    if (mergedData.length === 0 && fileNames.length === 0) {
      const label1 = "sensor_data_north";
      const label2 = "sensor_data_south";

      const rows1 = SAMPLE_ROWS_NORTH.map(r => ({ ...r, id_file: 1, label: label1 }));
      const rows2 = SAMPLE_ROWS_SOUTH.map(r => ({ ...r, id_file: 2, label: label2 }));

      setFileNames([`${label1}.csv`, `${label2}.csv`]);
      setFileLabels([label1, label2]);
      setMergedData([...rows1, ...rows2]);
    }
    didInitRef.current = true;
  }, []);

  // Set default axes
  useEffect(() => {
    if (!mergedData.length) return;
    if (xAxisKey && yAxisKey) return;

    const candidateKeys = canonicalHeaders.filter(
      (key) => !internalColumnKeys.has(key)
    );
    const isNumeric = (key: string) => {
      for (const row of mergedData) {
        const val = getCellValue(row, key);
        if (val !== undefined && val !== null && val !== "")
          return typeof val === "number";
      }
      return false;
    };

    const numericKeys = candidateKeys.filter(isNumeric);
    const nonNumericKeys = candidateKeys.filter((k) => !numericKeys.includes(k));

    if (!xAxisKey && numericKeys[0]) setXAxisKey(numericKeys[0]);
    if (!yAxisKey && numericKeys[1]) setYAxisKey(numericKeys[1]);
    if (!legendKey && nonNumericKeys[0]) setLegendKey(nonNumericKeys[0]);
  }, [
    mergedData,
    xAxisKey,
    yAxisKey,
    legendKey,
    canonicalHeaders,
    internalColumnKeys,
    getCellValue,
  ]);

  // --- Handlers ---
  const copyPivotTableToClipboard = () => {
    const text = pivotTable.map((row) => row.join("\t")).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopyStatus("Copied");
      setTimeout(() => setCopyStatus(""), 2000);
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    importCsvFiles(e.dataTransfer.files);
  };

  return (
    <div
      className="flex h-screen w-full bg-slate-50 text-slate-900 font-sans"
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      {/* Mobile Sidebar Toggle */}
      {isNarrow && !isSidebarOpen && (
        <Button
          variant="outline"
          size="icon"
          className="fixed top-4 left-4 z-50 bg-white shadow-md"
          onClick={() => setIsSidebarOpen(true)}
        >
          <Menu className="w-4 h-4" />
        </Button>
      )}

      {/* Sidebar */}
      {(isSidebarOpen || !isNarrow) && (
        <div className={cn("relative transition-all duration-300", isNarrow && "fixed inset-y-0 left-0 z-40")}>
          <Sidebar
            width={sidebarWidth}
            isNarrow={isNarrow}
            fileInputRef={fileInputRef}
            onImportClick={() => fileInputRef.current?.click()}
            onFileSelect={(e) => e.target.files && importCsvFiles(e.target.files)}
          >
            <div className="space-y-6 pb-10">
              <FileList
                fileNames={fileNames}
                fileLabels={fileLabels}
                onUpdateLabel={updateFileLabel}
              />

              <FilterPanel
                mergedData={mergedData}
                canonicalHeaders={canonicalHeaders}
                canonicalHeaderGroups={canonicalHeaderGroups}
                columnFilters={columnFilters}
                setColumnFilters={setColumnFilters}
                onClearFilters={() => setColumnFilters({})}
                onClearAllData={clearAllData}
              />

              <AxisSelector
                canonicalHeaders={canonicalHeaders}
                canonicalHeaderGroups={canonicalHeaderGroups}
                xAxisKey={xAxisKey}
                setXAxisKey={setXAxisKey}
                yAxisKey={yAxisKey}
                setYAxisKey={setYAxisKey}
                legendKey={legendKey}
                setLegendKey={setLegendKey}
                onCopyPivotCtx={copyPivotTableToClipboard}
                copyStatus={copyStatus}
              />
            </div>

            {/* Parse Errors */}
            {parseErrorMessages.length > 0 && (
              <div className="mx-3 mt-4 p-2 bg-rose-50 border border-rose-200 rounded text-rose-800 text-xs">
                <div className="flex justify-between items-center mb-1 font-bold">
                  <span>Errors</span>
                  <button onClick={() => setParseErrorMessages([])} className="underline">Clear</button>
                </div>
                <ul className="list-disc pl-4 space-y-1 max-h-32 overflow-auto">
                  {parseErrorMessages.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            )}
          </Sidebar>
          {isNarrow && (
            <div
              className="fixed inset-0 bg-black/20 z-30"
              onClick={() => setIsSidebarOpen(false)}
            />
          )}
        </div>
      )}

      {/* Main Content */}
      <MainContent>
        {/* Top Bar for View Switching */}
        <div className="h-14 border-b border-slate-200 bg-white px-4 flex items-center justify-between shadow-sm flex-shrink-0">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab("chart")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                activeTab === "chart"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
              )}
            >
              <BarChart3 className="w-4 h-4" />
              Chart
            </button>
            <button
              onClick={() => setActiveTab("table")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                activeTab === "table"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
              )}
            >
              <TableIcon className="w-4 h-4" />
              Data
            </button>
          </div>

          <div className="text-xs text-slate-400">
            {mergedData.length.toLocaleString()} rows imported
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 p-4 overflow-hidden relative">
          {mergedData.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
              <div className="p-4 rounded-full bg-indigo-50 text-indigo-200">
                <BarChart3 className="w-12 h-12" />
              </div>
              <div className="text-center">
                <p className="text-lg font-medium text-slate-600">No Data Loaded</p>
                <p className="text-sm">Drag & drop CSV files here or use the Import button</p>
              </div>
            </div>
          ) : (
            <>
              {activeTab === "chart" && (
                <div className="h-full w-full animate-in fade-in zoom-in-95 duration-300">
                  <ChartView pivotTable={pivotTable} />
                </div>
              )}
              {activeTab === "table" && (
                <div className="h-full w-full animate-in fade-in zoom-in-95 duration-300">
                  <DataTable data={pivotTable} />
                </div>
              )}
            </>
          )}

          {/* Drag Overlay Hint */}
          <div className="absolute inset-0 bg-indigo-500/10 border-4 border-indigo-500 border-dashed rounded-xl z-50 pointer-events-none opacity-0 transition-opacity duration-200 [.drag-over_&]:opacity-100 flex items-center justify-center">
            <div className="text-indigo-600 font-bold text-xl bg-white/90 px-6 py-3 rounded-xl shadow-lg">
              Drop CSV files here
            </div>
          </div>
        </div>
      </MainContent>
    </div>
  );
};

export default App;
