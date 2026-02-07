import { useMemo, useState } from "react";
import { CsvRow, ColumnFiltersState, CanonicalHeaderGroup } from "../types";

export const useFiltering = (
    mergedData: CsvRow[],
    canonicalHeaderGroups: Map<string, CanonicalHeaderGroup>
) => {
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>({});

    const filteredRows = useMemo<CsvRow[]>(() => {
        if (!mergedData.length) return [];
        const filterEntries = Object.entries(columnFilters);
        if (!filterEntries.length) return mergedData;

        return mergedData.filter((row) =>
            filterEntries.every(([canonicalKey, filterValue]) => {
                if (filterValue === "") return true;
                const group = canonicalHeaderGroups.get(canonicalKey);
                if (!group) return true;

                return group.originals.some((originalKey) => {
                    const cellValue = row[originalKey];
                    return String(cellValue) === String(filterValue);
                });
            })
        );
    }, [mergedData, columnFilters, canonicalHeaderGroups]);

    return {
        columnFilters,
        setColumnFilters,
        filteredRows,
    };
};
