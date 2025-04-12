import { useState, useEffect } from "react";
import Plot from "react-plotly.js";
import Papa from "papaparse";
import ReactDataSheet from "react-datasheet";
import "react-datasheet/lib/react-datasheet.css";

const sampleData1 = [
  { category: "A", x: 1, y: 10 },
  { category: "B", x: 2, y: 20 },
  { category: "A", x: 3, y: 30 },
  { category: "B", x: 4, y: 40 },
  { category: "C", x: 5, y: 50 },
];

const colors = ["blue", "red", "green", "orange", "purple", "brown"];

const App = () => {
  const [data, setData] = useState<any[]>([]);
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [xAxis, setXAxis] = useState<string>("");
  const [yAxis, setYAxis] = useState<string>("");
  const [legend, setLegend] = useState<string>("");
  const [pivotData, setPivotData] = useState<any[][]>([]);
  const [filters, setFilters] = useState<{ [key: string]: string }>({});
  const [copyFeedback, setCopyFeedback] = useState<string>("");

  useEffect(() => {
    setData(sampleData1);
    setFilteredData(sampleData1);
    setHeaders(Object.keys(sampleData1[0]));
    initializeAxes(sampleData1);
  }, []);

  const initializeAxes = (data: any[]) => {
    const firstRow = data[0];
    const numericColumns = Object.keys(firstRow).filter(
      (key) => typeof firstRow[key] === "number"
    );

    if (numericColumns.length >= 2) {
      setXAxis(numericColumns[0]);
      setYAxis(numericColumns[1]);
      const remainingColumns = Object.keys(firstRow).filter(
        (key) => !numericColumns.includes(key)
      );
      setLegend(remainingColumns[0] || "");
    }
  };

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsedData = Papa.parse(text, {
        header: true,
        dynamicTyping: true,
      });
      setData(parsedData.data);
      setFilteredData(parsedData.data);
      setHeaders(parsedData.meta.fields || []);
      if (parsedData.meta.fields && parsedData.meta.fields.length > 0) {
        initializeAxes(parsedData.data);
      }
    };
    reader.readAsText(file);
  };

  const copyPivotTable = () => {
    const text = pivotData.map((row) => row.join("\t")).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback("コピーしました");
      setTimeout(() => setCopyFeedback(""), 2000);
    });
  };

  // ファイルが選択されたときの処理
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  // ドラッグアンドドロップの処理
  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      processFile(file);
    }
  };

  // ドラッグオーバー時の処理（デフォルト動作を無効化）
  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // オプションを生成する関数
  const renderOptions = (headers: string[]) => {
    return headers.map((header, index) => (
      <option key={index} value={header}>
        {header}
      </option>
    ));
  };

  const generatePivotTable = () => {
    const pivot: any = {};
    filteredData.forEach((row) => {
      const rowKey = row[xAxis];
      const colKey = legend ? row[legend] : ""; // 空白が選択された場合は空文字列
      if (!pivot[rowKey]) {
        pivot[rowKey] = {};
      }
      pivot[rowKey][colKey] = row[yAxis];
    });

    const pivotHeaders = legend
      ? Array.from(new Set(data.map((row) => row[legend])))
      : [""]; // 空白が選択された場合は1つの列
    const pivotRows = Object.keys(pivot).map((rowKey) => {
      const row = [rowKey];
      pivotHeaders.forEach((header) => {
        row.push(pivot[rowKey][header] || "");
      });
      return row;
    });

    setPivotData([["", ...pivotHeaders], ...pivotRows]);
  };

  const applyFilters = () => {
    const filtered = data.filter((row) =>
      Object.entries(filters).every(
        ([key, value]) => row[key] === value || value === ""
      )
    );
    setFilteredData(filtered);
  };

  const clearFilters = () => {
    setFilters({});
    setFilteredData(data);
  };

  const renderFilterOptions = (header: string) => {
    const uniqueValues = Array.from(new Set(data.map((row) => row[header])));
    return uniqueValues.map((value, index) => (
      <option key={index} value={value}>
        {value}
      </option>
    ));
  };

  return (
    <div
      className="p-4 bg-gray-100 min-h-screen"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <h1 className="text-3xl font-bold mb-6 text-center text-blue-600">
        drop2graph
      </h1>
      <div className="flex flex-col items-center">
        <input
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className="mb-4 p-2 border border-gray-300 rounded shadow-sm"
        />

        {/* フィルタUI */}
        <div
          id="filter-ui"
          className="w-full max-w-md mb-6 bg-white p-4 rounded shadow-md"
        >
          <h2 className="text-lg font-semibold mb-2 text-gray-700">
            フィルタ設定
          </h2>
          {headers.map((header, index) => (
            <div key={index} className="flex items-center mb-2">
              <label className="mr-2 w-1/3 text-gray-600">{header}:</label>
              <select
                value={filters[header] || ""}
                onChange={(e) =>
                  setFilters({ ...filters, [header]: e.target.value })
                }
                className="w-2/3 p-1 border border-gray-300 rounded"
              >
                <option value="">全て</option>
                {renderFilterOptions(header)}
              </select>
            </div>
          ))}
          <div className="flex justify-between mt-4">
            <button
              id="apply-filters-button"
              onClick={applyFilters}
              className="p-2 bg-green-500 text-white rounded shadow"
            >
              フィルタを適用
            </button>
            <button
              id="clear-filters-button"
              onClick={clearFilters}
              className="p-2 bg-red-500 text-white rounded shadow"
            >
              フィルタをクリア
            </button>
          </div>
        </div>

        {/* テーブル表示 */}
        <div className="w-full max-w-2xl mb-6 bg-white p-4 rounded shadow-md">
          <h2 className="text-lg font-semibold mb-2 text-gray-700">
            データテーブル
          </h2>
          <table id="data-table" className="table-auto w-full border-collapse">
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
              {filteredData.map((row, index) => (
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

        {/* 列選択ボックス */}
        <div
          id="axis-selection"
          className="w-full max-w-md mb-6 bg-white p-4 rounded shadow-md"
        >
          <h2 className="text-lg font-semibold mb-2 text-gray-700">軸の選択</h2>
          <div className="flex flex-col">
            <label className="mr-2 text-gray-600">X軸:</label>
            <select
              value={xAxis}
              onChange={(e) => setXAxis(e.target.value)}
              className="mb-2 p-1 border border-gray-300 rounded"
            >
              {renderOptions(headers)}
            </select>

            <label className="mr-2 text-gray-600">Y軸:</label>
            <select
              value={yAxis}
              onChange={(e) => setYAxis(e.target.value)}
              className="mb-2 p-1 border border-gray-300 rounded"
            >
              {renderOptions(headers)}
            </select>

            <label className="mr-2 text-gray-600">凡例:</label>
            <select
              value={legend}
              onChange={(e) => setLegend(e.target.value)}
              className="p-1 border border-gray-300 rounded"
            >
              <option value="">なし</option>
              {renderOptions(headers)}
            </select>
          </div>
        </div>

        {/* ピボットテーブル生成ボタン */}
        <button
          id="generate-pivot-button"
          onClick={generatePivotTable}
          className="mb-4 p-2 bg-blue-500 text-white rounded shadow"
        >
          ピボットテーブルを生成
        </button>

        {/* コピー機能 */}
        <button
          id="copy-pivot-button"
          onClick={copyPivotTable}
          className="mb-4 p-2 bg-yellow-500 text-white rounded shadow"
        >
          コピー
        </button>
        {copyFeedback && (
          <div className="mt-2 text-green-500">{copyFeedback}</div>
        )}

        {/* 折れ線グラフ表示 */}
        <div className="w-full max-w-2xl mb-6 bg-white p-4 rounded shadow-md">
          <h2 className="text-lg font-semibold mb-2 text-gray-700">
            グラフ表示
          </h2>
          <Plot
            data={
              pivotData.length > 1
                ? pivotData[0].slice(1).map((header, index) => ({
                    x: pivotData.slice(1).map((row) => row[0]),
                    y: pivotData.slice(1).map((row) => row[index + 1]),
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

        {/* ピボットテーブル表示 */}
        {pivotData.length > 0 && (
          <div
            id="pivot-table"
            className="w-full max-w-2xl bg-white p-4 rounded shadow-md"
          >
            <h2 className="text-lg font-bold mb-2 text-gray-700">
              ピボットテーブル
            </h2>
            <ReactDataSheet
              data={pivotData.map((row) =>
                row.map((cell) => ({ value: cell }))
              )}
              valueRenderer={(cell) => cell.value}
              onCellsChanged={(changes) => {
                const grid = pivotData.map((row) => [...row]);
                changes.forEach(({ cell, row, col, value }) => {
                  grid[row][col] = value;
                });
                setPivotData(grid);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
