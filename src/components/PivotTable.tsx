import React, { useMemo } from "react";
import { useReactTable, getCoreRowModel } from "@tanstack/react-table";
import type { ColumnDef } from "@tanstack/react-table";

type SalesData = {
  region: string;
  product: string;
  sales: number;
};

type CsvRow = Record<string, string | number | boolean | null>;


type PivotTableProps = {
  salesData: CsvRow[];
  columns: string[];
};

const PivotTable: React.FC<PivotTableProps> = ({ salesData, columns }) => {
  const pivotData = (data: typeof salesData) => {
    const result: Record<
      string,
      Record<string, { total: number; count: number }>
    > = {};

    data.forEach(({ region, product, sales }) => {
      if (!result[region]) result[region] = {};
      if (!result[region][product])
        result[region][product] = { total: 0, count: 0 };
      result[region][product].total += sales;
      result[region][product].count += 1;
    });

    return Object.entries(result).map(([region, products]) => {
      const productEntries = Object.entries(products).reduce(
        (acc, [product, { total, count }]) => {
          acc[product] = total / count; // 平均値を計算
          return acc;
        },
        {} as Record<string, number>
      );

      return {
        region,
        ...productEntries,
      };
    });
  };

  const data = useMemo(() => pivotData(salesData), [salesData]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div>
      <table border={1}>
        <thead>
          <tr>
            {table
              .getHeaderGroups()
              .map((group) =>
                group.headers.map((header) => (
                  <th key={header.id}>
                    {typeof header.column.columnDef.header === "function"
                      ? header.column.columnDef.header(header.getContext())
                      : header.column.columnDef.header}
                  </th>
                ))
              )}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => {
            console.log("Row:", row);
            return (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => {
                  console.log("Cell:", cell);
                  return (
                    <td key={cell.id}>{cell.getValue() as React.ReactNode}</td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default PivotTable;
