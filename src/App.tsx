import { useState, useEffect } from "react";
import Plot from "react-plotly.js";
import Papa from "papaparse";
import ReactDataSheet from "react-datasheet";
import "react-datasheet/lib/react-datasheet.css";

// サンプルデータの定義
const sample_data = [
  { category: "A", x: 1, y: 10 },
  { category: "B", x: 2, y: 20 },
  { category: "A", x: 3, y: 30 },
  { category: "B", x: 4, y: 40 },
  { category: "C", x: 5, y: 50 },
];

// グラフの色設定
const colors = [
  "blue",
  "red",
  "green",
  "orange",
  "purple",
  "brown",
  "pink",
  "yellow",
  "cyan",
  "magenta",
  "lime",
  "teal",
];
const App = () => {
  // ステートの初期化
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [data, set_data] = useState<any[]>([]);
  const [filtered_data, set_filtered_data] = useState<any[]>([]);
  const [headers, set_headers] = useState<string[]>([]);
  const [x_axis, set_x_axis] = useState<string>("");
  const [y_axis, set_y_axis] = useState<string>("");
  const [legend, set_legend] = useState<string>("");
  const [pivot_data, set_pivot_data] = useState<any[][]>([]);
  const [filters, set_filters] = useState<{ [key: string]: string }>({});
  const [copy_feedback, set_copy_feedback] = useState<string>("");
  const [tab_active, set_tab_active] = useState<string>("");

  // 初期データの設定
  useEffect(() => {
    set_data(sample_data);
    set_filtered_data(sample_data);
    set_headers(Object.keys(sample_data[0]));
    initialize_axes(sample_data);
    set_tab_active("chart");
  }, []);

  // 軸の初期化
  const initialize_axes = (data: any[]) => {
    const first_row = data[0];
    const numeric_columns = Object.keys(first_row).filter(
      (key) => typeof first_row[key] === "number"
    );

    if (numeric_columns.length >= 2) {
      set_x_axis(numeric_columns[0]);
      set_y_axis(numeric_columns[1]);
      const remaining_columns = Object.keys(first_row).filter(
        (key) => !numeric_columns.includes(key)
      );
      set_legend(remaining_columns[0] || "");
    }
  };

  // ファイルの処理
  const process_file = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed_data = Papa.parse(text, {
        header: true,
        dynamicTyping: true,
      });
      // 空欄の行を除外
      parsed_data.data = parsed_data.data.filter((row: any) =>
        Object.values(row).some((value) => value !== null && value !== "")
      );

      set_data(parsed_data.data);
      set_filtered_data(parsed_data.data);
      set_headers(parsed_data.meta.fields || []);
      if (parsed_data.meta.fields && parsed_data.meta.fields.length > 0) {
        initialize_axes(parsed_data.data);
      }
    };
    reader.readAsText(file);
  };

  // ピボットテーブルのコピー
  const copy_pivot_table = () => {
    const text = pivot_data.map((row) => row.join("\t")).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      set_copy_feedback("コピーしました");
      setTimeout(() => set_copy_feedback(""), 2000);
    });
  };

  const handle_button_click = () => {
    document.getElementById("file-input")?.click();
  };

  // ファイル変更時の処理
  const handle_file_change = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const names = Array.from(files).map((file) => file.name);
      setFileNames(names);
      Array.from(files).forEach((file) => process_file(file));
    }
  };

  // タブクリック時の処理

  const handle_tab_click = (tabname: string) => () => {
    set_tab_active(tabname);
  };

  // ドロップイベントの処理
  const handle_drop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const files = event.dataTransfer.files;
    if (files) {
      const names = Array.from(files).map((file) => file.name);
      setFileNames(names);
      Array.from(files).forEach((file) => process_file(file as File));
    }
  };

  // ドラッグオーバーイベントの処理
  const handle_drag_over = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // オプションのレンダリング
  const render_options = (headers: string[]) => {
    return headers.map((header, index) => (
      <option key={index} value={header}>
        {header}
      </option>
    ));
  };

  // ピボットテーブルの生成
  const generate_pivot_table = () => {
    const pivot: any = {};
    filtered_data.forEach((row) => {
      const row_key = row[x_axis];
      const col_key = legend ? row[legend] : "";
      if (!pivot[row_key]) {
        pivot[row_key] = {};
      }
      pivot[row_key][col_key] = row[y_axis];
    });

    const pivot_headers = legend
      ? Array.from(new Set(data.map((row) => row[legend])))
      : [""];
    const pivot_rows = Object.keys(pivot).map((row_key) => {
      const row = [row_key];
      pivot_headers.forEach((header) => {
        row.push(pivot[row_key][header] || "");
      });
      return row;
    });

    set_pivot_data([["", ...pivot_headers], ...pivot_rows]);
  };

  // フィルタの適用
  const apply_filters = () => {
    const filtered = data.filter(
      (row) =>
        Object.entries(filters).every(
          ([key, value]) => row[key] === value || value === ""
        ) && row.id !== null
    );
    set_filtered_data(filtered);
  };

  // フィルタのクリア
  const clear_filters = () => {
    set_filters({});
    set_filtered_data(data);
  };

  // フィルタオプションのレンダリング
  const render_filter_options = (header: string) => {
    const unique_values = Array.from(new Set(data.map((row) => row[header])));
    return unique_values.map((value, index) => (
      <option key={index} value={value}>
        {value}
      </option>
    ));
  };

  return (
    <div className="flex" onDrop={handle_drop} onDragOver={handle_drag_over}>
      {/* Sidebar */}
      <div className="w-1/4 bg-gray-100 border-r border-gray-400 space-y-4 h-screen overflow-y-auto">
        <div className="bg-purple-300 text-center py-4">
          <h1 className="text-2xl font-semibold text-blue-900">drop2graph</h1>
          <p className="text-sm text-black">drag and drop files</p>
        </div>
        {/* File List */}

        <div className="space-y-1">
          <h2 className="font-bold">ファイル</h2>
          <table className="w-full break-all">
            <thead className="bg-blue-800 text-white text-center">
              <tr>
                <th className="border-b p-2">id</th>
                <th className="border-b p-2">file</th>
                <th className="border-b p-2">label</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border-b p-2">1</td>
                <td className="border-b p-2">sample1.csv</td>
                <td className="border-b p-2">sample1</td>
              </tr>
              <tr>
                <td className="border-b p-2">2</td>
                <td className="border-b p-2">sample2.csv</td>
                <td className="border-b p-2">sample2</td>
              </tr>
              <tr>
                <td className="border-b p-2">3</td>
                <td className="border-b p-2">itemaa</td>
                <td className="border-b p-2">iteaaaaaaaaaaaaa</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Data List */}
        <div className="space-y-1">
          <details className="group mb-4 border border-gray-300 rounded">
            {/* 折り畳み用ヘッダー */}
            <summary
              className="
      flex justify-between items-center
      p-2 bg-gray-100 cursor-pointer
      select-none
    "
            >
          <h2 className="font-bold">データ</h2>
          {/* 矢印アイコンは group-open で回転 */}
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

            {/* 折り畳まれる内容 */}
            <div className="p-2">
              <table id="data-table" className="w-full break-all">
                <thead className="bg-blue-800 text-white">
                  <tr>
                    {headers.map((header, index) => (
                      <th key={index} className="p-2 border-b text-center">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered_data.map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-gray-100">
                      {headers.map((header, i) => (
                        <td key={i} className="p-2 border px-4 text-gray-700">
                          {row[header]}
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
          <h2 className="font-bold">フィルタ設定</h2>
          <div className="space-y-1 px-2">
            {headers.map((header, index) => (
              <div key={index} className="flex items-center space-x-2">
                <label className="w-32">{header}:</label>
                <select
                  value={filters[header] || ""}
                  onChange={(e) =>
                    set_filters({ ...filters, [header]: e.target.value })
                  }
                  className="block w-full"
                >
                  <option value="">全て</option>
                  {render_filter_options(header)}
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-between mt-4">
            <button
              id="apply-filters-button"
              onClick={apply_filters}
              className="p-2 bg-green-600 text-black rounded shadow"
            >
              フィルタを適用
            </button>
            <button
              id="clear-filters-button"
              onClick={clear_filters}
              className="p-2 bg-red-600 text-black rounded shadow"
            >
              フィルタをクリア
            </button>
          </div>
        </div>

        {/* Axis Settings */}
        <div id="axis-setting" className="space-y-1 px-2">
          <h2 className="font-bold">軸設定</h2>

          <div className="flex items-center space-x-2">
            <label className="w-12">X軸:</label>
            <select
              value={x_axis}
              onChange={(e) => set_x_axis(e.target.value)}
              className="block w-full"
            >
              <option>Voltage(V)</option>
              {render_options(headers)}
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <label className="w-12">Y軸:</label>
            <select
              value={y_axis}
              onChange={(e) => set_y_axis(e.target.value)}
              className="block w-full"
            >
              <option>Current(A)</option>
              {render_options(headers)}
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <label className="w-12">凡例:</label>
            <select
              value={legend}
              onChange={(e) => set_legend(e.target.value)}
              className="block w-full"
            >
              <option value="">なし</option>
              {render_options(headers)}
            </select>
          </div>
          <button
            id="generate-pivot-button"
            onClick={generate_pivot_table}
            className="p-2 bg-blue-600 text-black rounded shadow"
          >
            ピボットテーブルを生成
          </button>

          <button
            id="copy-pivot-button"
            onClick={copy_pivot_table}
            className="mb-4 p-2 bg-yellow-600 text-black rounded shadow"
          >
            コピー
          </button>
          {copy_feedback && (
            <div className="mt-2 text-green-500">{copy_feedback}</div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="w-3/4 h-screen px-2 flex-col">
        {/* タブ部分 */}
        <div className="p-2">
          <div className="flex text-lg font-bold space-x-2">
            <button className="border-b-2" onClick={handle_tab_click("chart")}>
              chart
            </button>
            <button className="border-b-2" onClick={handle_tab_click("table")}>
              table
            </button>
            <button className="border-b-2" onClick={handle_tab_click("aaa")}>
              aaa
            </button>
          </div>
        </div>

        <div className="flex-1 w-full">
          {tab_active == "chart" && (
            <Plot
              useResizeHandler
              style={{ width: "100%", height: "100%" }}
              data={
                pivot_data.length > 1
                  ? pivot_data[0].slice(1).map((header, index) => ({
                      x: pivot_data.slice(1).map((row) => row[0]),
                      y: pivot_data.slice(1).map((row) => row[index + 1]),
                      type: "scatter",
                      mode: "lines+markers",
                      marker: { color: colors[index % colors.length] },
                      name: header,
                    }))
                  : []
              }
              layout={{
                autosize: true,
                title: "ピボットテーブルの折れ線グラフ",
              }}
            />
          )}
          {pivot_data.length > 0 && (
            <div
              id="pivot-table"
              className="w-full bg-white p-4 rounded shadow-md mt-4"
            >
              <h2 className="text-lg font-bold mb-2 text-gray-700">
                ピボットテーブル
              </h2>
              <ReactDataSheet
                data={pivot_data.map((row) =>
                  row.map((cell) => ({ value: cell }))
                )}
                valueRenderer={(cell) => cell.value}
                onCellsChanged={(changes) => {
                  const grid = pivot_data.map((row) => [...row]);
                  changes.forEach(({ cell, row, col, value }) => {
                    grid[row][col] = value;
                  });
                  set_pivot_data(grid);
                }}
              />
            </div>
          )}
        </div>
      </div>
      {/* ファイル選択ボタン 

        <div className="mt-4 border border-black h-full flex justify-center items-center">
          <button className="bg-black text-white p-4">ファイル選択</button>
        </div>
        */}
    </div>
  );
};

export default App;
