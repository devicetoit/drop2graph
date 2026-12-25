import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Column, ColumnFilters, CsvRow } from "../types";
import { uniqueTexts } from "../lib/columns";
import { Button } from "./ui";

const SEARCH_THRESHOLD = 10;
const MAX_VISIBLE_VALUES = 200;

interface ValueListProps {
  rows: CsvRow[];
  column: Column;
  selected: string[];
  onChange: (values: string[]) => void;
}

const ValueList = ({ rows, column, selected, onChange }: ValueListProps) => {
  const [query, setQuery] = useState("");
  const values = useMemo(() => uniqueTexts(rows, column), [rows, column]);
  const matches = values.filter((value) => value.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="pb-3 pl-5">
      {values.length > SEARCH_THRESHOLD && (
        <input
          type="search"
          aria-label={`${column.display} の値を検索`}
          placeholder="値を検索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mb-1 h-8 w-full rounded border border-edge px-2 text-sm placeholder:text-ink-soft"
        />
      )}
      <ul className="max-h-56 overflow-y-auto">
        {matches.slice(0, MAX_VISIBLE_VALUES).map((value) => (
          <li key={value}>
            <label className="flex min-h-7 cursor-pointer items-center gap-2 rounded px-1 text-sm hover:bg-accent-wash">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-accent"
                checked={selected.includes(value)}
                onChange={(event) =>
                  onChange(event.target.checked ? [...selected, value] : selected.filter((item) => item !== value))
                }
              />
              <span className="truncate" title={value}>
                {value}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {matches.length === 0 && <p className="px-1 text-xs text-ink-soft">一致する値がありません。</p>}
      {matches.length > MAX_VISIBLE_VALUES && (
        <p className="px-1 pt-1 text-xs text-ink-soft">
          {matches.length.toLocaleString()}件中{MAX_VISIBLE_VALUES}件を表示しています。検索で絞ってください。
        </p>
      )}
    </div>
  );
};

const FilterItem = (props: ValueListProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { column, selected } = props;
  return (
    <details onToggle={(event) => setIsOpen(event.currentTarget.open)} className="group">
      <summary className="flex min-h-9 list-none items-center gap-1 rounded text-sm hover:bg-accent-wash [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 shrink-0 text-ink-soft transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        <span className="min-w-0 flex-1 truncate" title={column.display}>
          {column.display}
        </span>
        {selected.length > 0 && (
          <span className="mr-1 shrink-0 rounded bg-accent px-1.5 text-xs leading-5 text-white">
            {selected.length}件
          </span>
        )}
      </summary>
      {/* 値の一覧は列ごとに全行を走査するので、開いたときだけ作る */}
      {isOpen && <ValueList {...props} />}
    </details>
  );
};

interface FilterPanelProps {
  rows: CsvRow[];
  columns: Map<string, Column>;
  filters: ColumnFilters;
  onChange: (filters: ColumnFilters) => void;
}

export const FilterPanel = ({ rows, columns, filters, onChange }: FilterPanelProps) => {
  const isFiltered = Object.values(filters).some((values) => values.length > 0);
  return (
    <section>
      <div className="flex h-9 items-center justify-between">
        <h2 className="text-sm font-bold">絞り込み</h2>
        {isFiltered && (
          <Button variant="ghost" className="h-8 px-2 text-xs" onClick={() => onChange({})}>
            すべて解除
          </Button>
        )}
      </div>
      <div className="divide-y divide-rule border-y border-rule">
        {[...columns.values()].map((column) => (
          <FilterItem
            key={column.key}
            rows={rows}
            column={column}
            selected={filters[column.key] ?? []}
            onChange={(values) => onChange({ ...filters, [column.key]: values })}
          />
        ))}
      </div>
    </section>
  );
};
