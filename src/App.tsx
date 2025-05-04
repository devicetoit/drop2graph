//import { useState, useEffect } from "react";
import { useState, useEffect, useCallback } from "react";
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
const colors = ["blue", "red", "green", "orange", "purple", "brown", "pink"];

// レコードのキーが文字列、値が文字列・数値・真偽値・null の CSV 行データ型
type CsvRow = Record<string, string | number | boolean | null>;

const App = () => {
  // ステートの初期化
  const [file_names, set_file_names] = useState<string[]>([]);
  const [file_labels, set_file_labels] = useState<string[]>([]);
  const [merged_data, set_merged_data] = useState<CsvRow[]>([]);
  const [filtered_data, set_filtered_data] = useState<CsvRow[]>([]);

  const [headers, set_headers] = useState<string[]>([]);
  const [x_axis, set_x_axis] = useState<string>("");
  const [y_axis, set_y_axis] = useState<string>("");
  const [legend, set_legend] = useState<string>("");
  //const [pivot_data, set_pivot_data] = useState<any[][]>([]);
  const [pivot_data, set_pivot_data] = useState<(string | number)[][]>([]);

  const [filters, set_filters] = useState<{ [key: string]: string }>({});
  const [copy_feedback, set_copy_feedback] = useState<string>("");
  const [tab_active, set_tab_active] = useState<string>("");

  // 軸の初期化
  //const initialize_axes = (data: any[]) => {
  //const initialize_axes = (data: CsvRow[]) => {
  const initialize_axes = useCallback((data: CsvRow[]) => {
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
    //  };
  }, []);

  // データをマージしてステートに反映する関数
  //  const merge_data = (add_data: Papa.ParseResult<any>, id_file: number) => {

  //  const merge_data = (add_data: Papa.ParseResult<CsvRow>, id_file: number) => {
  const merge_data = useCallback(
    (add_data: Papa.ParseResult<CsvRow>, id_file: number) => {
      //const rawRows = add_data.data as any[];
      const rawRows = add_data.data;
      const with_id = rawRows.map((row) => ({ id_file, ...row }));
      const dropped_fields = add_data.meta.fields || [];
      const merged_fields = Array.from(
        new Set([...headers, ...dropped_fields])
      );
      set_merged_data((prev) => [...prev, ...with_id]);
      set_headers(merged_fields);
      initialize_axes(with_id);
      //  };
    },
    [headers, initialize_axes]
  );

  // 初期データの設定
  useEffect(() => {
    set_headers(["id_file"]);
    set_tab_active("chart");
    //const sample_parsed_data: ParseResult<any> = {
    const sample_parsed_data: Papa.ParseResult<CsvRow> = {
      data: sample_data,
      errors: [], // 追加
      meta: {
        fields: Object.keys(sample_data[0]),
        delimiter: ",", // 追加
        linebreak: "\n", // 追加
        aborted: false, // 追加
        truncated: false, // 追加
        cursor: 0, // 追加
      },
    };
    merge_data(sample_parsed_data, 0);
  }, [merge_data]);

  // ピボットテーブルのコピー
  const copy_pivot_table = () => {
    const text = pivot_data.map((row) => row.join("\t")).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      set_copy_feedback("コピーしました");
      setTimeout(() => set_copy_feedback(""), 2000);
    });
  };

  //  const handle_button_click = () => {
  //    document.getElementById("file-input")?.click();
  //  };

  // タブクリック時の処理
  const handle_tab_click = (tab_name: string) => () => {
    set_tab_active(tab_name);
  };

  // ドロップイベントの処理
  const handle_drop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const dropped_files = event.dataTransfer.files;
    const dropped_names: string[] = [];
    const dropped_labels: string[] = [];
    for (let i = 0; i < dropped_files.length; i++) {
      dropped_names.push(dropped_files[i].name);
      const base = dropped_names[i].replace(/\.[^/.]+$/, "");
      dropped_labels.push(base);
    }
    const merged_names = Array.from(new Set([...file_names, ...dropped_names]));
    const merged_labels = Array.from(
      new Set([...file_labels, ...dropped_labels])
    );
    set_file_names(merged_names);
    set_file_labels(merged_labels);
    Array.from(dropped_files).forEach((file, idx) =>
      process_file(file as File, file_names.length + idx + 1)
    );
  };

  const handleLabelChange = (index: number, value: string) => {
    const newLabels = [...file_labels];
    newLabels[index] = value;
    set_file_labels(newLabels);
  };

  // ドラッグオーバーイベントの処理
  const handle_drag_over = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // 工事中 ファイルの処理
  const process_file = (file: File, id_file: number) => {
    if (!file_names.includes(file.name)) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        //const parsed_data = Papa.parse(text, {

        // <CsvRow> ジェネリックで型を指定
        const parsed_data = Papa.parse<CsvRow>(text, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
        });
        merge_data(parsed_data, id_file);
      };
      reader.readAsText(file);
    }
  };

  // ピボットテーブルの生成
  const generate_pivot_table = () => {
    //const pivot: any = {};
    const pivot: Record<string, Record<string, number>> = {};

    filtered_data.forEach((row) => {
      const row_key = row[x_axis];
      const col_key = legend ? row[legend] : "";
      if (!pivot[row_key]) {
        pivot[row_key] = {};
      }
      pivot[row_key][col_key] = row[y_axis];
    });

    const pivot_headers = legend
      ? Array.from(new Set(filtered_data.map((row) => row[legend])))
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
    const filtered = merged_data.filter(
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
    set_filtered_data(merged_data);
  };

  // フィルタオプションのレンダリング
  const render_filter_options = (header: string) => {
    const unique_values = Array.from(
      new Set(merged_data.map((row) => row[header]))
    );
    return unique_values.map((value, index) => (
      <option key={index} value={value}>
        {value}
      </option>
    ));
  };

  // 軸オプションのレンダリング
  const render_axis_options = (headers: string[]) => {
    return headers.map((header, index) => (
      <option key={index} value={header}>
        {header}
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
                  {merged_data.map((row, rowIndex) => (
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
              {render_axis_options(headers)}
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
              {render_axis_options(headers)}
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
              {render_axis_options(headers)}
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
          {tab_active == "table" && (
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
                  changes.forEach(({ row, col, value }) => {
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
