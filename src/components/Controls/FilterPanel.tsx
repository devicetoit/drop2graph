import React from "react";
import { Select } from "../UI/Select";
import { Button } from "../UI/Button";
import { CanonicalHeaderGroup, ColumnFiltersState, CsvRow } from "../../types";
import { Card, CardContent } from "../UI/Card";
import { Filter, X, Trash2 } from "lucide-react";

interface FilterPanelProps {
    mergedData: CsvRow[];
    canonicalHeaders: string[];
    canonicalHeaderGroups: Map<string, CanonicalHeaderGroup>;
    columnFilters: ColumnFiltersState;
    setColumnFilters: React.Dispatch<React.SetStateAction<ColumnFiltersState>>;
    onClearFilters: () => void;
    onClearAllData: () => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
    mergedData,
    canonicalHeaders,
    canonicalHeaderGroups,
    columnFilters,
    setColumnFilters,
    onClearFilters,
    onClearAllData,
}) => {
    const renderFilterOptions = (canonicalKey: string) => {
        const group = canonicalHeaderGroups.get(canonicalKey);
        const values: Set<string> = new Set();

        if (group) {
            mergedData.forEach((row) => {
                group.originals.forEach((originalKey) => {
                    const value = row[originalKey];
                    if (value !== undefined && value !== null) values.add(String(value));
                });
            });
        }

        return Array.from(values).sort().map((value) => (
            <option key={value} value={value}>
                {value}
            </option>
        ));
    };

    if (mergedData.length === 0) return null;

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Filter className="w-3 h-3" /> Filters
                </h3>
                {(Object.keys(columnFilters).length > 0) && (
                    <button
                        onClick={onClearFilters}
                        className="text-[10px] text-rose-600 hover:text-rose-700 font-medium flex items-center gap-0.5"
                    >
                        <X className="w-3 h-3" /> Clear
                    </button>
                )}
            </div>

            <Card className="border-none shadow-sm bg-white">
                <CardContent className="p-3 space-y-3">
                    {canonicalHeaders.map((header) => {
                        const display = canonicalHeaderGroups.get(header)?.display ?? header;
                        return (
                            <div key={header} className="space-y-1">
                                <label className="text-xs font-medium text-slate-700 block truncate" title={display}>
                                    {display}
                                </label>
                                <Select
                                    value={columnFilters[header] ?? ""}
                                    onChange={(e) =>
                                        setColumnFilters((prev) => ({ ...prev, [header]: e.target.value }))
                                    }
                                    className="h-8 text-xs"
                                >
                                    <option value="">All</option>
                                    {renderFilterOptions(header)}
                                </Select>
                            </div>
                        );
                    })}
                </CardContent>
            </Card>

            <Button
                variant="destructive"
                size="sm"
                className="w-full text-xs gap-2 mt-4"
                onClick={onClearAllData}
            >
                <Trash2 className="w-3 h-3" />
                Reset All Data
            </Button>
        </div>
    );
};
