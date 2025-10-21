import React, { useMemo, useState, useEffect, useRef, useCallback } from "react";
import Plot from "react-plotly.js";
import Papa from "papaparse";

type CsvRow = Record<string, string | number | boolean | null>;

// Colors for plotting traces
const colors = ["blue", "red", "green", "orange", "purple", "brown", "pink"];

const App = () => {
  // core states
  const [file_names, set_file_names] = useState<string[]>([]);
  const [file_labels, set_file_labels] = useState<string[]>([]);
  const [merged_data, set_merged_data] = useState<CsvRow[]>([]);
  const [next_file_id, set_next_file_id] = useState<number>(1);
  const [filters, set_filters] = useState<Record<string, string | number>>({});
  const [x_axis, set_x_axis] = useState<string>("");
  const [y_axis, set_y_axis] = useState<string>("");
  const [legend, set_legend] = useState<string>("");
  const [copy_feedback, set_copy_feedback] = useState<string>("");
  const [parse_errors, set_parse_errors] = useState<string[]>([]);
  const [tab_active, set_tab_active] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Internal keys not to use as axes by default
  const internalKeys = useMemo(() => new Set(["id_file", "label"]), []);

  // 特定のキーに対して大文字小文字を区別しない同値関係を定義します（例: x/X, y/Y）。
  // ここに挙げていないキーは大文字小文字を区別します（例: id と Id）。
  const caseInsensitiveKeys = useMemo(() => new Set(["x", "y"]), []);

  const customEquivalenceGroups = useMemo(() => [
    ["category", "C"],
  ], []);

  const aliasMap = useMemo(() => {
    const m = new Map<string, string>();
    customEquivalenceGroups.forEach((group) => {
      if (!group.length) return;
      const canonical = group[0];
      group.forEach((name) => m.set(name, canonical));
    });
    return m;
  }, [customEquivalenceGroups]);

  const toCanonical = useCallback(
    (key: string) => {
      if (aliasMap.has(key)) return aliasMap.get(key)!;
      return caseInsensitiveKeys.has(key.toLowerCase()) ? key.toLowerCase() : key;
    },
    [aliasMap, caseInsensitiveKeys]
  );

  // Group headers by canonical key and keep a display label
  const headerGroups = useMemo(() => {
    const groups = new Map<string, { originals: string[]; display: string }>();
    merged_data.forEach((r) =>
      Object.keys(r).forEach((k) => {
        const c = toCanonical(k);
        if (!groups.has(c)) groups.set(c, { originals: [], display: k });
        const g = groups.get(c)!;
        if (!g.originals.includes(k)) g.originals.push(k);
        if (k.length === 1 && k === k.toUpperCase()) g.display = k;
      })
    );
    return groups;
  }, [merged_data, toCanonical]);

  // Canonical headers list
  const headers = useMemo(() => Array.from(headerGroups.keys()), [headerGroups]);

  // Resolve a value for a row given a canonical header
  const getCell = useCallback(
    (row: CsvRow, canonical: string): any => {
      const g = headerGroups.get(canonical);
      if (!g) return undefined;
      for (const orig of g.originals) {
        const v = (row as any)[orig];
        if (v !== undefined) return v;
      }
      return undefined;
    },
    [headerGroups]
  );

  // Sidebar resize state (desktop only)
  const [sidebarWidth, set_sidebarWidth] = useState<number>(320);
  const [isResizing, set_isResizing] = useState<boolean>(false);
  const [isNarrow, set_isNarrow] = useState<boolean>(typeof window !== "undefined" ? window.innerWidth < 768 : false);

  useEffect(() => {
    const onResize = () => set_isNarrow(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const min = 200;
    const max = Math.max(240, rect.width - 240);
    const w = Math.min(max, Math.max(min, e.clientX - rect.left));
    set_sidebarWidth(w);
  }, []);

  const stopResize = useCallback(() => {
    set_isResizing(false);
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", stopResize);
  }, [onMouseMove]);

  const startResize = useCallback(() => {
    set_isResizing(true);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", stopResize);
  }, [onMouseMove, stopResize]);

  // Derived filtered data
  const filtered_data = useMemo(() => {
    if (!merged_data.length) return [] as CsvRow[];
    const entries = Object.entries(filters);
    if (!entries.length) return merged_data;
    return merged_data.filter((row) =>
      entries.every(([k, v]) => {
        if (v === "") return true;
        const g = headerGroups.get(k);
        if (!g) return true;
        return g.originals.some((orig) => String((row as any)[orig]) === String(v));
      })
    );
  }, [merged_data, filters, headerGroups]);

  // Pivot grid derived from filtered_data and axes
  const pivot_data = useMemo(() => {
    if (!filtered_data.length || !x_axis || !y_axis) return [] as (string | number)[][];
    const pivot: Record<string, Record<string, number | string>> = {};
    filtered_data.forEach((row) => {
      const rowKeyVal = getCell(row, x_axis);
      const colKeyVal = legend ? getCell(row, legend) : "";
      const row_key = String(rowKeyVal);
      const col_key = String(colKeyVal);
      if (!pivot[row_key]) pivot[row_key] = {};
      const yv = getCell(row, y_axis);
      pivot[row_key][col_key] = (yv as number) ?? "";
    });
    const pivot_headers = legend
      ? Array.from(new Set(filtered_data.map((row) => String(getCell(row, legend)))))
      : [""];
    const pivot_rows = Object.keys(pivot).map((row_key) => {
      const row: (string | number)[] = [row_key];
      pivot_headers.forEach((header) => {
        row.push((pivot[row_key] as any)[header] ?? "");
      });
      return row;
    });
    return [["", ...pivot_headers], ...pivot_rows];
  }, [filtered_data, x_axis, y_axis, legend, getCell]);

  // Initialize axes when data arrives (once)
  useEffect(() => {
    if (!merged_data.length) return;
    if (x_axis && y_axis) return;
    const cands = headers.filter((k) => !internalKeys.has(k));
    const isNumericCanonical = (k: string) => {
      for (const row of merged_data) {
        const v = getCell(row, k);
        if (v !== undefined && v !== null && v !== "") return typeof v === "number";
      }
      return false;
    };
    const numeric = cands.filter(isNumericCanonical);
    const nonNumeric = cands.filter((k) => !numeric.includes(k));
    if (!x_axis && numeric[0]) set_x_axis(numeric[0]);
    if (!y_axis && numeric[1]) set_y_axis(numeric[1]);
    if (!legend && nonNumeric[0]) set_legend(nonNumeric[0]);
  }, [merged_data, x_axis, y_axis, legend, internalKeys, headers, getCell]);

  // Initial UI state
  useEffect(() => {
    set_tab_active("chart");
  }, []);

  // Copy pivot grid to clipboard
  const copy_pivot_table = () => {
    const text = pivot_data.map((row) => row.join("\t")).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      set_copy_feedback("Copied");
      setTimeout(() => set_copy_feedback(""), 2000);
    });
  };

  // Tab handling
  const handle_tab_click = (tab_name: string) => () => {
    set_tab_active(tab_name);
  };

  // Update label inline
  const handleLabelChange = (index: number, value: string) => {
    const newLabels = [...file_labels];
    newLabels[index] = value;
    set_file_labels(newLabels);
    const targetId = index + 1;
    set_merged_data((prev) =>
      prev.map((row) =>
        (row.id_file as number) === targetId ? { ...row, label: value } : row
      )
    );
  };

  // Shared import routine used by drop and file input
  const import_files = (files: FileList) => {
    const existing = new Set(file_names);
    const toImport: File[] = [];
    const newNames: string[] = [];
    const newLabels: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (existing.has(f.name)) continue;
      existing.add(f.name);
      toImport.push(f);
      newNames.push(f.name);
      newLabels.push(f.name.replace(/\.[^/.]+$/, ""));
    }
    if (newNames.length) set_file_names((prev) => [...prev, ...newNames]);
    if (newLabels.length) set_file_labels((prev) => [...prev, ...newLabels]);
    let id = next_file_id;
    toImport.forEach((file) => {
      process_file(file, id);
      id += 1;
    });
    if (id !== next_file_id) set_next_file_id(id);
  };

  // Handle drop files
  const handle_drop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    import_files(event.dataTransfer.files);
  };

  // Handle file input selection
  const handle_file_select = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      import_files(e.target.files);
      // allow selecting the same file again later
      e.target.value = "";
    }
  };

  // Drag over handler
  const handle_drag_over = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // Read a file and append rows
  const process_file = (file: File, id_file: number) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = Papa.parse<CsvRow>(text, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
      });
      if (parsed.errors && parsed.errors.length) {
        set_parse_errors((prev) => [
          ...prev,
          ...parsed.errors.map((err) => `${file.name}: ${err.message} (row: ${err.row ?? "-"})`),
        ]);
      }
      const base = file.name.replace(/\.[^/.]+$/, "");
      const with_id = parsed.data.map((row) => ({ id_file, label: base, ...row }));
      set_merged_data((prev) => [...prev, ...with_id]);
    };
    reader.onerror = () => {
      set_parse_errors((prev) => [...prev, `${file.name}: failed to read file`]);
    };
    reader.readAsText(file);
  };

  // Filter option rendering
  const render_filter_options = (header: string) => {
    const g = headerGroups.get(header);
    const values: any[] = [];
    if (g) {
      merged_data.forEach((row) => {
        g.originals.forEach((orig) => {
          const v = (row as any)[orig];
          if (v !== undefined) values.push(v);
        });
      });
    }
    const unique_values = Array.from(new Set(values));
    return unique_values.map((value, index) => (
      <option key={index} value={value as any}>
        {String(value)}
      </option>
    ));
  };

  // Axis options rendering
  const render_axis_options = (headers: string[]) => {
    return headers.map((header, index) => (
      <option key={index} value={header}>
        {headerGroups.get(header)?.display ?? header}
      </option>
    ));
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col md:flex-row ${isResizing ? "select-none" : ""}`}
      onDrop={handle_drop}
      onDragOver={handle_drag_over}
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
              onChange={handle_file_select}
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
                {file_names.map((fileName, index) => (
                  <tr key={index}>
                    <td className="border-b p-2">{index + 1}</td>
                    <td className="border-b p-2">{fileName}</td>
                    <td className="border-b p-2">
                      <input
                        type="text"
                        value={file_labels[index]}
                        onChange={(e) => handleLabelChange(index, e.target.value)}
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
        {parse_errors.length > 0 && (
          <div className="mx-2 p-2 bg-red-100 border border-red-300 rounded text-red-800">
            <div className="flex justify-between items-center mb-1">
              <span className="font-bold">CSV Parse Errors</span>
              <button
                className="text-sm underline"
                onClick={() => set_parse_errors([])}
              >
                Clear
              </button>
            </div>
            <ul className="list-disc pl-5 space-y-1 max-h-40 overflow-auto">
              {parse_errors.map((m, i) => (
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
                    {headers.map((header, index) => (
                      <th key={index} className="p-2 border-b text-center">
                        {headerGroups.get(header)?.display ?? header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {merged_data.map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-gray-100">
                      {headers.map((header, i) => (
                        <td key={i} className="p-2 border px-4 text-gray-700">
                          {String(getCell(row, header))}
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
            {headers.map((header, index) => (
              <div key={index} className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
                <label className="w-full sm:w-32">{headerGroups.get(header)?.display ?? header}:</label>
                <select
                  value={(filters as any)[header] ?? ""}
                  onChange={(e) =>
                    set_filters({ ...filters, [header]: e.target.value })
                  }
                  className="block w-full"
                >
                  <option value="">All</option>
                  {render_filter_options(header)}
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-between mt-4">
            <button
              id="clear-filters-button"
              onClick={() => set_filters({})}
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
              value={x_axis}
              onChange={(e) => set_x_axis(e.target.value)}
              className="block w-full"
            >
              {render_axis_options(headers)}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
            <label className="w-full sm:w-12">Y:</label>
            <select
              value={y_axis}
              onChange={(e) => set_y_axis(e.target.value)}
              className="block w-full"
            >
              {render_axis_options(headers)}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
            <label className="w-full sm:w-12">Legend:</label>
            <select
              value={legend}
              onChange={(e) => set_legend(e.target.value)}
              className="block w-full"
            >
              <option value="">None</option>
              {render_axis_options(headers)}
            </select>
          </div>

          <button
            id="copy-pivot-button"
            onClick={copy_pivot_table}
            className="mb-4 p-2 bg-yellow-600 text-black rounded shadow"
          >
            Copy Pivot Table
          </button>
          {copy_feedback && (
            <div className="mt-2 text-green-500">{copy_feedback}</div>
          )}
        </div>
      </div>

      {/* Resize handle (desktop only) */}
      <div
        className="hidden md:block w-1 bg-gray-300 cursor-col-resize"
        onMouseDown={startResize}
        title="Drag to resize sidebar"
      />

      {/* Main Content */}
      <div className="w-full md:flex-1 md:h-screen h-auto px-2 flex flex-col min-w-0">
        {/* Tabs */}
        <div className="p-2">
          <div className="flex text-lg font-bold space-x-2">
            <button className="border-b-2" onClick={handle_tab_click("chart")}>
              chart
            </button>
            <button className="border-b-2" onClick={handle_tab_click("table")}>
              table
            </button>
          </div>
        </div>

        <div className="flex-1 w-full">
          {tab_active == "chart" && (
            <Plot
              useResizeHandler
              style={{ width: "100%", height: "60vh" }}
              data={
                pivot_data.length > 1
                  ? pivot_data[0].slice(1).map((header, index) => ({
                      x: pivot_data.slice(1).map((row) => row[0]),
                      y: pivot_data.slice(1).map((row) => row[index + 1]),
                      type: "scatter",
                      mode: "lines+markers",
                      marker: { color: colors[index % colors.length] },
                      name: String(header),
                    }))
                  : []
              }
              layout={{
                autosize: true,
                title: "Pivot Result",
              }}
            />
          )}
          {tab_active == "table" && (
            <div id="pivot-table" className="w-full bg-white p-4 rounded shadow-md mt-4 overflow-x-auto">
              <h2 className="text-lg font-bold mb-2 text-gray-700">Pivot Table</h2>
              <table className="w-full min-w-max break-all border">
                <thead className="bg-blue-800 text-white">
                  <tr>
                    {pivot_data[0]?.map((h, i) => (
                      <th key={i} className="p-2 border-b text-center">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pivot_data.slice(1).map((row, r) => (
                    <tr key={r} className="hover:bg-gray-100">
                      {row.map((cell, c) => (
                        <td key={c} className="p-2 border px-4 text-gray-700">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      {/* File select button placeholder */}
    </div>
  );
};

export default App;
