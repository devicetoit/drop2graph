import { useState, useEffect } from "react";
import Plot from "react-plotly.js";
import Papa from "papaparse";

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
  //const [csvData, setCsvData] = useState<any[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [xAxis, setXAxis] = useState<string>("");
  const [yAxis, setYAxis] = useState<string>("");
  const [legend, setLegend] = useState<string>("");

  useEffect(() => {
    //setCsvData(sampleData1);
    setData(sampleData1);
    setHeaders(Object.keys(sampleData1[0]));
    setXAxis(Object.keys(sampleData1[0])[0]);
    setYAxis(Object.keys(sampleData1[0])[1]);
    setLegend(Object.keys(sampleData1[0])[2]);
  }, []);

  // ファイルを処理する共通関数
  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsedData = Papa.parse(text, {
        header: true,
        dynamicTyping: true,
      });
      setData(parsedData.data);
      setHeaders(parsedData.meta.fields || []);
    };
    reader.readAsText(file);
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

  return (
    <div className="p-4" onDrop={handleDrop} onDragOver={handleDragOver}>
      <h1 className="text-xl font-bold mb-4">drop2graph</h1>

      {/* ファイル選択ボタン */}
      <input type="file" accept=".csv" onChange={handleFileChange} />

      {/* 列選択ボックス */}
      <div className="mt-4 flex flex-col">
        <label className="mr-2">X軸:</label>
        <select value={xAxis} onChange={(e) => setXAxis(e.target.value)}>
          {renderOptions(headers)}
        </select>

        <label className="mt-4 mr-2">Y軸:</label>
        <select value={yAxis} onChange={(e) => setYAxis(e.target.value)}>
          {renderOptions(headers)}
        </select>

        <label className="mt-4 mr-2">凡例:</label>
        <select value={legend} onChange={(e) => setLegend(e.target.value)}>
          {renderOptions(headers)}
        </select>
      </div>

      {/* 折れ線グラフ表示 */}
      <Plot
        data={
          headers.length > 0 && legend
            ? Array.from(
                new Set(data.map((row) => row[legend]).filter(Boolean))
              ).map((legendValue, index) => ({
                x: data
                  .filter((row) => row[legend] === legendValue)
                  .map((row) => row[xAxis]),
                y: data
                  .filter((row) => row[legend] === legendValue)
                  .map((row) => row[yAxis]),
                type: "scatter",
                mode: "lines+markers",
                marker: { color: colors[index % colors.length] }, // 色を割り当て
                name: legendValue,
              }))
            : []
        }
        layout={{ width: 720, height: 440, title: "折れ線グラフ" }}
      />

      {/* テーブル表示 */}
      <table className="table-auto mt-4">
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={index} className="px-4 py-2">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, index) => (
            <tr key={index}>
              {headers.map((header, i) => (
                <td key={i} className="border px-4 py-2">
                  {row[header]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default App;
