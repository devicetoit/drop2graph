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

const sampleData2 = [
  { category: "A", x: 12, y: -10 },
  { category: "B", x: 23, y: -20 },
  { category: "A", x: 34, y: -30 },
  { category: "B", x: 45, y: -40 },
  { category: "C", x: 56, y: -50 },
];




const App = () => {
  const [sampleData3, setSampleData3] = useState<any[]>([]);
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

  console.log(sampleData1);

  console.log(sampleData3);

  const sampleData = sampleData3;
  const [filter, setFilter] = useState<string>("All");
  const [filteredData, setFilteredData] = useState(sampleData);


  // フィルター適用処理
  const applyFilter = () => {
    if (filter === "All") {
      setFilteredData(sampleData);
    } else {
      setFilteredData(sampleData.filter((d) => d.category === filter));
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-xl font-bold mb-4">Drop2Graph</h1>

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
