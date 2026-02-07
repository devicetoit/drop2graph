import React from "react";
import Plot from "react-plotly.js";
import { Card } from "../UI/Card";

interface ChartViewProps {
    pivotTable: (string | number)[][];
    title?: string;
    className?: string;
}

const TRACE_COLORS = [
    "#4f46e5", // Indigo 600
    "#e11d48", // Rose 600
    "#059669", // Emerald 600
    "#d97706", // Amber 600
    "#7c3aed", // Violet 600
    "#db2777", // Pink 600
    "#2563eb", // Blue 600
    "#0891b2", // Cyan 600
];

export const ChartView: React.FC<ChartViewProps> = ({
    pivotTable,
    title = "Details",
    className,
}) => {
    if (pivotTable.length <= 1) {
        return (
            <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                No data to display. Please select valid X and Y axes.
            </div>
        );
    }

    // Extract headers and data rows
    const headers = pivotTable[0];
    const dataRows = pivotTable.slice(1);

    // The first column is the X-axis (shared across series)
    const xValues = dataRows.map((row) => row[0]);

    // Subsequent columns are Y-values for each series
    const series = headers.slice(1).map((header, index) => {
        const yValues = dataRows.map((row) => row[index + 1]);
        return {
            x: xValues,
            y: yValues,
            type: "scatter" as const,
            mode: "lines+markers" as const,
            marker: { color: TRACE_COLORS[index % TRACE_COLORS.length] },
            name: String(header) || "Series " + (index + 1),
        };
    });

    return (
        <Card className={`w-full h-full p-2 bg-white shadow-sm border border-slate-200 overflow-hidden ${className}`}>
            <Plot
                useResizeHandler
                style={{ width: "100%", height: "100%" }}
                data={series}
                layout={{
                    autosize: true,
                    title: {
                        text: title,
                        font: { family: "Inter, sans-serif", size: 16, color: "#1e293b" },
                    },
                    font: { family: "Inter, sans-serif", color: "#64748b" },
                    margin: { l: 50, r: 20, t: 40, b: 40 },
                    legend: { orientation: "h", y: -0.1 },
                    xaxis: {
                        gridcolor: "#f1f5f9",
                        zerolinecolor: "#e2e8f0"
                    },
                    yaxis: {
                        gridcolor: "#f1f5f9",
                        zerolinecolor: "#e2e8f0"
                    },
                    paper_bgcolor: "transparent",
                    plot_bgcolor: "transparent"
                }}
                config={{ displayModeBar: true, displaylogo: false }}
            />
        </Card>
    );
};
