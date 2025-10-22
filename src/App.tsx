import React, { useMemo, useState, useEffect, useRef, useCallback } from "react";
import Plot from "react-plotly.js";
import Papa from "papaparse";

type CsvRow = Record<string, string | number | boolean | null>;
type ColumnFiltersState = Record<string, string | number>;
type CanonicalHeaderGroup = { originals: string[]; display: string };

const TRACE_COLORS = ["blue", "red", "green", "orange", "purple", "brown", "pink"];
const DEFAULT_SIDEBAR_WIDTH = 320;
const MIN_SIDEBAR_WIDTH = 200;
const MIN_CONTENT_WIDTH = 240;
const MOBILE_BREAKPOINT = 768;

const getInitialIsNarrow = () =>
  typeof window !== "undefined" ? window.innerWidth < MOBILE_BREAKPOINT : false;

const App = () => {
  // Core state
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [fileLabels, setFileLabels] = useState<string[]>([]);
  const [mergedData, setMergedData] = useState<CsvRow[]>([]);
  const [nextFileId, setNextFileId] = useState<number>(1);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>({});
  const [xAxisKey, setXAxisKey] = useState<string>("");
  const [yAxisKey, setYAxisKey] = useState<string>("");
  const [legendKey, setLegendKey] = useState<string>("");
  const [copyStatus, setCopyStatus] = useState<string>("");
  const [parseErrorMessages, setParseErrorMessages] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Keys reserved for internal metadata; exclude them from axis suggestions
  const internalColumnKeys = useMemo(() => new Set(["id_file", "label"]), []);

  // Keys treated as case-insensitive equivalents (e.g., "X" and "x")

  const caseInsensitiveColumnKeys = useMemo(() => new Set(["x", "y"]), []);

  const customAliasGroups = useMemo(() => [
    ["category", "C"],
  ], []);

  const aliasLookup = useMemo(() => {
    const m = new Map<string, string>();
    customAliasGroups.forEach((group) => {
      if (!group.length) return;
      const canonical = group[0];
      group.forEach((name) => m.set(name, canonical));
    });
    return m;
  }, [customAliasGroups]);

  const toCanonicalKey = useCallback(
    (key: string): string => {
      if (aliasLookup.has(key)) return aliasLookup.get(key)!;
      return caseInsensitiveColumnKeys.has(key.toLowerCase()) ? key.toLowerCase() : key;
    },
    [aliasLookup, caseInsensitiveColumnKeys]
  );

  // Group headers by canonical key and keep a display label
  const canonicalHeaderGroups = useMemo(() => {
    const groupMap = new Map<string, CanonicalHeaderGroup>();
    mergedData.forEach((row) =>
      Object.keys(row).forEach((key) => {
        const canonicalKey = toCanonicalKey(key);
        if (!groupMap.has(canonicalKey)) groupMap.set(canonicalKey, { originals: [], display: key });
        const group = groupMap.get(canonicalKey)!;
        if (!group.originals.includes(key)) group.originals.push(key);
        if (key.length === 1 && key === key.toUpperCase()) group.display = key;
      })
    );
    return groupMap;
  }, [mergedData, toCanonicalKey]);

  // List of canonical header keys
  const canonicalHeaders = useMemo<string[]>(() => Array.from(canonicalHeaderGroups.keys()), [canonicalHeaderGroups]);

  // Resolve a row value given a canonical header
  const getCellValue = useCallback(
    (row: CsvRow, canonical: string): unknown => {
      const group = canonicalHeaderGroups.get(canonical);
      if (!group) return undefined;
      for (const originalKey of group.originals) {
        const value = (row as Record<string, unknown>)[originalKey];
        if (value !== undefined) return value;
      }
      return undefined;
    },
    [canonicalHeaderGroups]
  );

  // Sidebar resize state (desktop only)
  const [sidebarWidth, setSidebarWidth] = useState<number>(DEFAULT_SIDEBAR_WIDTH);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [isNarrow, setIsNarrow] = useState<boolean>(getInitialIsNarrow);

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < MOBILE_BREAKPOINT);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleSidebarResizeMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const minWidth = MIN_SIDEBAR_WIDTH;
    const maxWidth = Math.max(MIN_CONTENT_WIDTH, rect.width - MIN_CONTENT_WIDTH);
    const width = Math.min(maxWidth, Math.max(minWidth, e.clientX - rect.left));
    setSidebarWidth(width);
  }, []);

  const stopSidebarResize = useCallback(() => {
    setIsResizing(false);
    window.removeEventListener("mousemove", handleSidebarResizeMove);
    window.removeEventListener("mouseup", stopSidebarResize);
  }, [handleSidebarResizeMove]);

  const startSidebarResize = useCallback(() => {
    setIsResizing(true);
    window.addEventListener("mousemove", handleSidebarResizeMove);
    window.addEventListener("mouseup", stopSidebarResize);
  }, [handleSidebarResizeMove, stopSidebarResize]);

  // Filter rows according to the selected column filters
  const filteredRows = useMemo<CsvRow[]>(() => {
    if (!mergedData.length) return [];
    const filterEntries = Object.entries(columnFilters);
    if (!filterEntries.length) return mergedData;
    return mergedData.filter((row) =>
      filterEntries.every(([canonicalKey, filterValue]) => {
        if (filterValue === "") return true;
        const group = canonicalHeaderGroups.get(canonicalKey);
        if (!group) return true;
        return group.originals.some((originalKey) => {
          const cellValue = (row as Record<string, unknown>)[originalKey];
          return String(cellValue) === String(filterValue);
        });
      })
    );
  }, [mergedData, columnFilters, canonicalHeaderGroups]);

  // Build a pivot table from the filtered rows and selected axes
  const pivotTable = useMemo<(string | number)[][]>(() => {
    if (!filteredRows.length || !xAxisKey || !yAxisKey) return [] as (string | number)[][];
    const pivotMatrix: Record<string, Record<string, number | string>> = {};
    filteredRows.forEach((row) => {
      const rowKeyValue = getCellValue(row, xAxisKey);
      const legendKeyValue = legendKey ? getCellValue(row, legendKey) : "";
      const rowKey = String(rowKeyValue);
      const colKey = String(legendKeyValue);
      if (!pivotMatrix[rowKey]) pivotMatrix[rowKey] = {};
      const yv = getCellValue(row, yAxisKey);
      pivotMatrix[rowKey][colKey] = (yv as number) ?? "";
    });
    const legendColumnKeys = legendKey
      ? Array.from(new Set(filteredRows.map((row) => String(getCellValue(row, legendKey)))))
      : [""];
    const bodyRows = Object.keys(pivotMatrix).map((rowKey) => {
      const row: (string | number)[] = [rowKey];
      legendColumnKeys.forEach((header) => {
        row.push((pivotMatrix[rowKey] as any)[header] ?? "");
      });
      return row;
    });
    return [["", ...legendColumnKeys], ...bodyRows];
  }, [filteredRows, xAxisKey, yAxisKey, legendKey, getCellValue]);

  // Initialize axis and legend defaults when data arrives
  useEffect(() => {
    if (!mergedData.length) return;
    if (xAxisKey && yAxisKey) return;
    const candidateKeys = canonicalHeaders.filter((key) => !internalColumnKeys.has(key));
    const isNumericCanonical = (canonicalKey: string) => {
      for (const row of mergedData) {
        const value = getCellValue(row, canonicalKey);
        if (value !== undefined && value !== null && value !== "") return typeof value === "number";
      }
      return false;
    };
    const numericKeys = candidateKeys.filter(isNumericCanonical);
    const nonNumericKeys = candidateKeys.filter((key) => !numericKeys.includes(key));
    if (!xAxisKey && numericKeys[0]) setXAxisKey(numericKeys[0]);
    if (!yAxisKey && numericKeys[1]) setYAxisKey(numericKeys[1]);
    if (!legendKey && nonNumericKeys[0]) setLegendKey(nonNumericKeys[0]);
  }, [mergedData, xAxisKey, yAxisKey, legendKey, internalColumnKeys, canonicalHeaders, getCellValue]);

  // Set initial UI state
  useEffect(() => {
    setActiveTab("chart");
  }, []);

  // Copy pivot table to the clipboard
  const copyPivotTableToClipboard = () => {
    const text = pivotTable.map((row) => row.join("\t")).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopyStatus("Copied");
      setTimeout(() => setCopyStatus(""), 2000);
    });
  };

  // Tab handling helpers
  const handleTabSelection = useCallback((tabName: string) => {
    setActiveTab(tabName);
  }, []);

  // Update file label inline
  const updateFileLabel = (index: number, value: string) => {
    const newLabels = [...fileLabels];
    newLabels[index] = value;
    setFileLabels(newLabels);
    const targetId = index + 1;
    setMergedData((prev) =>
      prev.map((row) =>
        (row.id_file as number) === targetId ? { ...row, label: value } : row
      )
    );
  };

  // Shared import routine used by drag-and-drop and file input
  const importCsvFiles = (files: FileList) => {
    const existingNames = new Set(fileNames);
    const pendingFiles: File[] = [];
    const nextNames: string[] = [];
    const nextLabels: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (existingNames.has(f.name)) continue;
      existingNames.add(f.name);
      pendingFiles.push(f);
      nextNames.push(f.name);
      nextLabels.push(f.name.replace(/\.[^/.]+$/, ""));
    }
    if (nextNames.length) setFileNames((prev) => [...prev, ...nextNames]);
    if (nextLabels.length) setFileLabels((prev) => [...prev, ...nextLabels]);
    let nextId = nextFileId;
    pendingFiles.forEach((file) => {
      parseCsvFile(file, nextId);
      nextId += 1;
    });
    if (nextId !== nextFileId) setNextFileId(nextId);
  };

  // Drag-and-drop handler
  const handleFileDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    importCsvFiles(event.dataTransfer.files);
  };

  // File input selection handler
  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      importCsvFiles(e.target.files);
      // allow selecting the same file again later
      e.target.value = "";
    }
  };

  // Drag-over handler
  const handleDragOverEvent = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // Read a CSV file and append rows
  const parseCsvFile = (file: File, fileId: number) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = Papa.parse<CsvRow>(text, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
      });
      if (parsed.errors && parsed.errors.length) {
        setParseErrorMessages((prev) => [
          ...prev,
          ...parsed.errors.map((err) => `${file.name}: ${err.message} (row: ${err.row ?? "-"})`),
        ]);
      }
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const rowsWithIds = parsed.data.map((row) => ({ id_file: fileId, label: baseName, ...row }));
      setMergedData((prev) => [...prev, ...rowsWithIds]);
    };
    reader.onerror = () => {
      setParseErrorMessages((prev) => [...prev, `${file.name}: failed to read file`]);
    };
    reader.readAsText(file);
  };

  // Filter option rendering
  const renderFilterOptionNodes = (canonicalKey: string) => {
    const group = canonicalHeaderGroups.get(canonicalKey);
    const values: Array<string | number | boolean | null> = [];
    if (group) {
      mergedData.forEach((row) => {
        group.originals.forEach((originalKey) => {
          const value = (row as Record<string, unknown>)[originalKey];
          if (value !== undefined) values.push(value as string | number | boolean | null);
        });
      });
    }
    const uniqueValues = Array.from(new Set(values));
    return uniqueValues.map((value, index) => (
      <option key={index} value={String(value)}>
        {String(value)}
      </option>
    ));
  };

  // Axis options rendering
  const renderAxisOptionNodes = (headerKeys: string[]) =>
    headerKeys.map((key, index) => (
      <option key={index} value={key}>
        {canonicalHeaderGroups.get(key)?.display ?? key}
      </option>
    ));

  return (
    <div
      ref={containerRef}
      className={`flex flex-col md:flex-row ${isResizing ? "select-none" : ""}`}
      onDrop={handleFileDrop}
      onDragOver={handleDragOverEvent}
    >
      {/* Sidebar */}
      <div
        className="w-full bg-gray-100 md:border-r border-b md:border-b-0 border-gray-400 space-y-4 md:h-screen h-auto overflow-y-auto"
        style={!isNarrow ? { width: sidebarWidth, flex: "0 0 auto" } : undefined}
      >
        <div className="bg-purple-300 text-center py-4 px-2">
          <h1 className="text-2xl font-semibold text-blue-900">drop2graph</h1>
          <p className="text-sm text-black">Drag and drop CSV files</p>
          <div className="mt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1 rounded bg-blue-600 text-white shadow hover:bg-blue-700 active:bg-blue-800"
            >
              Upload CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              multiple
              className="hidden"
              onChange={handleFileSelection}
            />
          </div>
        </div>
        {/* File List */}

        <div className="space-y-1 px-2">
          <h2 className="font-bold">Files</h2>
          <div className="overflow-x-auto">
            <table id="file_list" className="w-full break-all">
              <thead className="bg-blue-800 text-white text-center">
                <tr>
                  <th className="border-b p-2">id</th>
                  <th className="border-b p-2">file</th>
                  <th className="border-b p-2">label</th>
                </tr>
              </thead>
              <tbody>
                {fileNames.map((fileName, index) => (
                  <tr key={index}>
                    <td className="border-b p-2">{index + 1}</td>
                    <td className="border-b p-2">{fileName}</td>
                    <td className="border-b p-2">
                      <input
                        type="text"
                        value={fileLabels[index]}
                        onChange={(e) => updateFileLabel(index, e.target.value)}
                        className="w-full p-1 border rounded"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Parse Errors */}
        {parseErrorMessages.length > 0 && (
          <div className="mx-2 p-2 bg-red-100 border border-red-300 rounded text-red-800">
            <div className="flex justify-between items-center mb-1">
              <span className="font-bold">CSV Parse Errors</span>
              <button
                className="text-sm underline"
                onClick={() => setParseErrorMessages([])}
              >
                Clear
              </button>
            </div>
            <ul className="list-disc pl-5 space-y-1 max-h-40 overflow-auto">
              {parseErrorMessages.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Data List */}
        <div className="space-y-1">
          <details className="group mb-4 border border-gray-300 rounded">
            {/* Collapsible header */}
            <summary
              className="
      flex justify-between items-center
      p-2 bg-gray-100 cursor-pointer
      select-none
    "
            >
              <h2 className="font-bold">Data</h2>
              {/* Icon rotates with group-open */}
              <svg
                className="
        w-4 h-4 transform transition-transform duration-200
        group-open:rotate-90
      "
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </summary>

            {/* Collapsed content */}
            <div className="p-2 overflow-x-auto">
              <table id="data-table" className="w-full min-w-max break-all">
                <thead className="bg-blue-800 text-white">
                  <tr>
                    {canonicalHeaders.map((canonicalKey, index) => (
                      <th key={index} className="p-2 border-b text-center">
                        {canonicalHeaderGroups.get(canonicalKey)?.display ?? canonicalKey}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mergedData.map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-gray-100">
                      {canonicalHeaders.map((canonicalKey, i) => (
                        <td key={i} className="p-2 border px-4 text-gray-700">
                          {String(getCellValue(row, canonicalKey))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
        {/* Filter Settings */}
        <div id="filter-ui" className="space-y-1">
          <h2 className="font-bold">Filters</h2>
          <div className="space-y-1 px-2">
            {canonicalHeaders.map((canonicalKey, index) => (
              <div key={index} className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
                <label className="w-full sm:w-32">{canonicalHeaderGroups.get(canonicalKey)?.display ?? canonicalKey}:</label>
                <select
                  value={(columnFilters as any)[canonicalKey] ?? ""}
                  onChange={(e) =>
                    setColumnFilters((prev) => ({ ...prev, [canonicalKey]: e.target.value }))
                  }
                  className="block w-full"
                >
                  <option value="">All</option>
                  {renderFilterOptionNodes(canonicalKey)}
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-between mt-4">
            <button
              id="clear-filters-button"
              onClick={() => setColumnFilters({})}
              className="p-2 bg-red-600 text-black rounded shadow"
            >
              Clear Filters
            </button>
          </div>
        </div>

        {/* Axis Settings */}
        <div id="axis-setting" className="space-y-1 px-2">
          <h2 className="font-bold">Axes</h2>

          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
            <label className="w-full sm:w-12">X:</label>
            <select
              value={xAxisKey}
              onChange={(e) => setXAxisKey(e.target.value)}
              className="block w-full"
            >
              {renderAxisOptionNodes(canonicalHeaders)}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
            <label className="w-full sm:w-12">Y:</label>
            <select
              value={yAxisKey}
              onChange={(e) => setYAxisKey(e.target.value)}
              className="block w-full"
            >
              {renderAxisOptionNodes(canonicalHeaders)}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
            <label className="w-full sm:w-12">Legend:</label>
            <select
              value={legendKey}
              onChange={(e) => setLegendKey(e.target.value)}
              className="block w-full"
            >
              <option value="">None</option>
              {renderAxisOptionNodes(canonicalHeaders)}
            </select>
          </div>

          <button
            id="copy-pivot-button"
            onClick={copyPivotTableToClipboard}
            className="mb-4 p-2 bg-yellow-600 text-black rounded shadow"
          >
            Copy Pivot Table
          </button>
          {copyStatus && (
            <div className="mt-2 text-green-500">{copyStatus}</div>
          )}
        </div>
      </div>

      {/* Resize handle (desktop only) */}
      <div
        className="hidden md:block w-1 bg-gray-300 cursor-col-resize"
        onMouseDown={startSidebarResize}
        title="Drag to resize sidebar"
      />

      {/* Main Content */}
      <div className="w-full md:flex-1 md:h-screen h-auto px-2 flex flex-col min-w-0">
        {/* Tabs */}
        <div className="p-2">
          <div className="flex text-lg font-bold space-x-2">
            <button className="border-b-2" onClick={() => handleTabSelection("chart")}>
              chart
            </button>
            <button className="border-b-2" onClick={() => handleTabSelection("table")}>
              table
            </button>
          </div>
        </div>

        <div className="flex-1 w-full">
          {activeTab === "chart" && (
            <Plot
              useResizeHandler
              style={{ width: "100%", height: "60vh" }}
              data={
                pivotTable.length > 1
                  ? pivotTable[0].slice(1).map((seriesHeader, seriesIndex) => ({
                      x: pivotTable.slice(1).map((row) => row[0]),
                      y: pivotTable.slice(1).map((row) => row[seriesIndex + 1]),
                      type: "scatter",
                      mode: "lines+markers",
                      marker: { color: TRACE_COLORS[seriesIndex % TRACE_COLORS.length] },
                      name: String(seriesHeader),
                    }))
                  : []
              }
              layout={{
                autosize: true,
                title: "Pivot Result",
              }}
            />
          )}
          {activeTab === "table" && (
            <div id="pivot-table" className="w-full bg-white p-4 rounded shadow-md mt-4 overflow-x-auto">
              <h2 className="text-lg font-bold mb-2 text-gray-700">Pivot Table</h2>
              <table className="w-full min-w-max break-all border">
                <thead className="bg-blue-800 text-white">
                  <tr>
                    {pivotTable[0]?.map((headerCell, cellIndex) => (
                      <th key={cellIndex} className="p-2 border-b text-center">{headerCell}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pivotTable.slice(1).map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-gray-100">
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="p-2 border px-4 text-gray-700">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
