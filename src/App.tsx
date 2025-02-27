import { useState } from "react";
import Plot from "react-plotly.js";

const sampleData = [
  { category: "A", x: 1, y: 10 },
  { category: "B", x: 2, y: 20 },
  { category: "A", x: 3, y: 30 },
  { category: "B", x: 4, y: 40 },
  { category: "C", x: 5, y: 50 },
];

// Start Generation Here
const csvData = [];

useEffect(() => {
  fetch("/path/to/your/data.csv")
    .then((response) => response.text())
    .then((data) => {
      const rows = data.split("\n");
      const headers = rows[0].split(",");
      for (let i = 1; i < rows.length; i++) {
        const values = rows[i].split(",");
        const obj = {};
        headers.forEach((header, index) => {
          obj[header.trim()] = values[index].trim();
        });
        csvData.push(obj);
      }
    })
    .catch((error) => console.error("Error loading CSV data:", error));
}, []);


const App = () => {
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
