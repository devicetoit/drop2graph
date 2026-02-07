import { useMemo } from "react";
import { CsvRow } from "../types";

export const usePivotTable = (
    filteredRows: CsvRow[],
    xAxisKey: string,
    yAxisKey: string,
    legendKey: string,
    getCellValue: (row: CsvRow, canonical: string) => unknown
) => {
    return useMemo<(string | number)[][]>(() => {
        if (!filteredRows.length || !xAxisKey || !yAxisKey) return [] as (string | number)[][];

        const pivotMatrix: Record<string, Record<string, number | string>> = {};

        filteredRows.forEach((row) => {
            const rowKeyValue = getCellValue(row, xAxisKey);
            const legendKeyValue = legendKey ? getCellValue(row, legendKey) : "";
            const rowKey = String(rowKeyValue);
            const colKey = String(legendKeyValue);

            if (!pivotMatrix[rowKey]) pivotMatrix[rowKey] = {};
            const yv = getCellValue(row, yAxisKey);
            // Ensure we treat it as number if possible or keep as is
            pivotMatrix[rowKey][colKey] = (yv as number) ?? "";
        });

        const legendColumnKeys = legendKey
            ? Array.from(new Set(filteredRows.map((row) => String(getCellValue(row, legendKey)))))
            : [""];

        const bodyRows = Object.keys(pivotMatrix).map((rowKey) => {
            const row: (string | number)[] = [rowKey];
            legendColumnKeys.forEach((header) => {
                row.push((pivotMatrix[rowKey] as any)[header] ?? "");
            });
            return row;
        });

        // sorting x-axis if possible (numeric) - original code didn't explicitly sort, 
        // but object keys iteration order is not guaranteed. 
        // For now we keep original behavior but it might be improved later.

        return [["", ...legendColumnKeys], ...bodyRows];
    }, [filteredRows, xAxisKey, yAxisKey, legendKey, getCellValue]);
};
