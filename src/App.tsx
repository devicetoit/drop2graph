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

  // 初期データの設定
  useEffect(() => {
    set_data(sample_data);
    set_filtered_data(sample_data);
    set_headers(Object.keys(sample_data[0]));
    initialize_axes(sample_data);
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
    <div
      className="p-4 bg-gray-100 min-h-screen w-full"
      //onDrop={handle_drop}
      onDragOver={handle_drag_over}
    >
      <div id="app-body" className="w-full bg-white p-4 rounded shadow-md">
        <h1 className="text-3xl font-bold mb-6 text-center text-blue-600">
          drop2graph
        </h1>

        <div
          className="flex justify-center items-center w-full h-full"
          onDrop={handle_drop}
          onDragOver={handle_drag_over}
        >
          <div className="w-9/12 bg-white rounded-lg border-2 border-dashed border-gray-300 p-4 flex flex-col items-center justify-center">
            <button
              onClick={handle_button_click}
              //className="p-2 bg-blue-600 text-black rounded shadow-sm mb-2"
              className="w-40 h-16 text-white cursor-pointer outline-none 
              border-none text-base text-center font-bold transition-all 
              duration-300 ease-linear relative bg-[#0c0c0c] 
              rounded-[10px] hover:bg-[#3838ff]"
>
              ファイルを選択
            </button>
            <span className="text-gray-500">or drag and drop files here</span>
            <input
              id="file-input"
              type="file"
              accept=".csv"
              onChange={handle_file_change}
              className="hidden"
              multiple
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 w-full">
        <div className="flex flex-col space-y-4">
          {/* 読み込んだファイル一覧の表示 */}
          {fileNames.length > 0 && (
            <div className="w-9/12 bg-white rounded-lg p-4 mt-4">
              <h2 className="text-lg font-semibold mb-2 text-gray-700">
                読み込んだファイル一覧
              </h2>
              <table className="table-auto w-full border-collapse">
                <thead>
                  <tr>
                    <th className="px-4 py-2 border-b text-left text-gray-600">
                      ファイル名
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fileNames.map((name, index) => (
                    <tr key={index} className="hover:bg-gray-100">
                      <td className="border px-4 py-2 text-gray-700">{name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div id="filter-ui" className="w-full bg-white p-4 rounded shadow-md">
            <h2 className="text-lg font-semibold mb-2 text-gray-700">
              フィルタ設定
            </h2>
            {headers.map((header, index) => (
              <div key={index} className="flex items-center mb-2">
                <label className="mr-2 w-1/3 text-gray-600">{header}:</label>
                <select
                  value={filters[header] || ""}
                  onChange={(e) =>
                    set_filters({ ...filters, [header]: e.target.value })
                  }
                  className="w-2/3 p-1 border border-gray-300 rounded"
                >
                  <option value="">全て</option>
                  {render_filter_options(header)}
                </select>
              </div>
            ))}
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

          <div className="w-full bg-white p-4 rounded shadow-md">
            <h2 className="text-lg font-semibold mb-2 text-gray-700">
              データテーブル
            </h2>
            <table
              id="data-table"
              className="table-auto w-full border-collapse"
            >
              <thead>
                <tr>
                  {headers.map((header, index) => (
                    <th
                      key={index}
                      className="px-4 py-2 border-b text-left text-gray-600"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered_data.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-100">
                    {headers.map((header, i) => (
                      <td key={i} className="border px-4 py-2 text-gray-700">
                        {row[header]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="flex flex-col space-y-4">
          <div
            id="axis-selection"
            className="w-full bg-white p-4 rounded shadow-md"
          >
            <h2 className="text-lg font-semibold mb-2 text-gray-700">
              軸の選択
            </h2>
            <div className="flex flex-col">
              <label className="mr-2 text-gray-600">X軸:</label>
              <select
                value={x_axis}
                onChange={(e) => set_x_axis(e.target.value)}
                className="mb-2 p-1 border border-gray-300 rounded"
              >
                {render_options(headers)}
              </select>

              <label className="mr-2 text-gray-600">Y軸:</label>
              <select
                value={y_axis}
                onChange={(e) => set_y_axis(e.target.value)}
                className="mb-2 p-1 border border-gray-300 rounded"
              >
                {render_options(headers)}
              </select>

              <label className="mr-2 text-gray-600">凡例:</label>
              <select
                value={legend}
                onChange={(e) => set_legend(e.target.value)}
                className="p-1 border border-gray-300 rounded"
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
          <div className="w-full mb-6 bg-white p-4 rounded shadow-md">
            <h2 className="text-lg font-semibold mb-2 text-gray-700">
              グラフ表示
            </h2>
            <Plot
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
                width: 720,
                height: 440,
                title: "ピボットテーブルの折れ線グラフ",
              }}
            />
          </div>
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
    </div>
  );
};

export default App;
