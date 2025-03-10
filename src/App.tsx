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

const App = () => {
  const [sampleData3, setSampleData3] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>("All");
  const [filteredData, setFilteredData] = useState(sampleData3);

  // ファイルが選択されたときの処理
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        // CSVデータを解析して状態に保存
        const parsedData = Papa.parse(text, {
          header: true,
          dynamicTyping: true,
        }).data;
        setSampleData3(parsedData);
        setFilteredData(parsedData);
      };
      reader.readAsText(file);
    }
  };

  // ドラッグアンドドロップの処理
  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        // CSVデータを解析して状態に保存
        const parsedData = Papa.parse(text, {
          header: true,
          dynamicTyping: true,
        }).data;
        setSampleData3(parsedData);
        setFilteredData(parsedData);
      };
      reader.readAsText(file);
    }
  };

  // ドラッグオーバー時の処理（デフォルト動作を無効化）
  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  // コンポーネントの初回マウント時にCSVデータをフェッチ
  useEffect(() => {
    fetch("/public/data.csv")
      .then((response) => response.text())
      .then((data) => {
        const parsedData = Papa.parse(data, {
          header: true,
          dynamicTyping: true,
        }).data;
        setSampleData3(parsedData);
      });
  }, []);

  //console.log(sampleData1);
  //console.log(sampleData3);

  const sampleData = sampleData1;

  // フィルター適用処理
  const applyFilter = () => {
    if (filter === "All") {
      setFilteredData(sampleData);
    } else {
      setFilteredData(sampleData.filter((d) => d.category === filter));
    }
  };

  return (
    <div className="p-4" onDrop={handleDrop} onDragOver={handleDragOver}>
      <h1 className="text-xl font-bold mb-4">Drop2Graph</h1>

      {/* ファイル選択ボタン */}
      <input type="file" accept=".csv" onChange={handleFileChange} />

      {/* フィルタードロップダウン */}
      <label className="block mb-2">カテゴリを選択：</label>
      <select
        className="border p-2 rounded"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="All">すべて</option>
        <option value="A">A</option>
        <option value="B">B</option>
        <option value="C">C</option>
      </select>

      {/* フィルター適用ボタン */}
      <button
        className="ml-2 px-4 py-2 bg-blue-500 text-white rounded"
        onClick={applyFilter}
      >
        適用
      </button>

      {/* フィルター前のデータをテーブルとして表示 */}
      <table className="table-auto mt-4">
        <thead>
          <tr>
            <th className="px-4 py-2">カテゴリ</th>
            <th className="px-4 py-2">X</th>
            <th className="px-4 py-2">Y</th>
          </tr>
        </thead>
        <tbody>
          {sampleData.map((d, index) => (
            <tr key={index}>
              <td className="border px-4 py-2">{d.category}</td>
              <td className="border px-4 py-2">{d.x}</td>
              <td className="border px-4 py-2">{d.y}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* グラフ表示 */}
      <Plot
        data={[
          {
            x: filteredData.map((d) => d.x),
            y: filteredData.map((d) => d.y),
            type: "scatter",
            mode: "lines+markers",
            marker: { color: "blue" },
          },
        ]}
        layout={{ title: "フィルタリングされたデータ" }}
      />
    </div>
  );
};

export default App;
