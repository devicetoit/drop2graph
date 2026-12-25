import { useMemo, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import type { Pivot, PivotRow } from "../types";
import { cn } from "../lib/utils";
import { IconButton, Select } from "./ui";

const PAGE_SIZES = [20, 50, 100, 500];
const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;
const helper = createColumnHelper<PivotRow>();

export const PivotTable = ({ pivot }: { pivot: Pivot }) => {
  const [sorting, setSorting] = useState<SortingState>([]);
  const columns = useMemo(
    () => [
      helper.accessor((row) => row.x ?? undefined, { id: "x", header: pivot.xName, sortUndefined: "last" }),
      ...pivot.seriesNames.map((name, index) =>
        helper.accessor((row) => row.cells[index] ?? undefined, {
          id: `series-${name}`,
          header: name,
          sortUndefined: "last",
        })
      ),
    ],
    [pivot]
  );

  const table = useReactTable({
    data: pivot.rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    initialState: { pagination: { pageSize: 50 } },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  const { pageIndex, pageSize } = table.getState().pagination;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
          <thead>
            <tr>
              {table.getFlatHeaders().map((header, index) => {
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sorted ? ARIA_SORT[sorted] : "none"}
                    className={cn(
                      "sticky top-0 z-10 border-b border-edge bg-desk p-0 text-left font-bold",
                      index === 0 && "left-0 z-20"
                    )}
                  >
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className="flex w-full items-center gap-1 px-4 py-2.5 whitespace-nowrap hover:bg-accent-wash focus-visible:-outline-offset-2"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {sorted === "asc" && <ArrowUp className="size-3.5" />}
                      {sorted === "desc" && <ArrowDown className="size-3.5" />}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="group">
                {row.getVisibleCells().map((cell, index) => (
                  <td
                    key={cell.id}
                    className={cn(
                      "border-b border-rule-minor bg-paper px-4 py-2 whitespace-nowrap group-hover:bg-desk",
                      index === 0 && "sticky left-0 border-r border-r-rule"
                    )}
                  >
                    {String(cell.getValue() ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-rule px-3 py-2 text-sm">
        <Select
          aria-label="1ページの行数"
          className="h-8"
          value={pageSize}
          onChange={(event) => table.setPageSize(Number(event.target.value))}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}行ずつ
            </option>
          ))}
        </Select>
        <div className="flex items-center gap-1">
          <IconButton label="前のページ" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            <ChevronLeft className="size-4" />
          </IconButton>
          <span className="tabular-nums">
            {pageIndex + 1} / {table.getPageCount()}
          </span>
          <IconButton label="次のページ" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            <ChevronRight className="size-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
};
