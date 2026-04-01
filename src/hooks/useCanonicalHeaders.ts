import { useMemo, useCallback } from "react";
import { CsvRow, CanonicalHeaderGroup } from "../types";

const CASE_INSENSITIVE_KEYS = new Set(["x", "y"]);
const CUSTOM_ALIAS_GROUPS = [["category", "C"]];

export const useCanonicalHeaders = (mergedData: CsvRow[]) => {
    const internalColumnKeys = useMemo(() => new Set(["id_file", "label"]), []);

    const aliasLookup = useMemo(() => {
        const m = new Map<string, string>();
        CUSTOM_ALIAS_GROUPS.forEach((group) => {
            if (!group.length) return;
            const canonical = group[0];
            group.forEach((name) => m.set(name, canonical));
        });
        return m;
    }, []);

    const toCanonicalKey = useCallback(
        (key: string): string => {
            if (aliasLookup.has(key)) return aliasLookup.get(key)!;
            return CASE_INSENSITIVE_KEYS.has(key.toLowerCase()) ? key.toLowerCase() : key;
        },
        [aliasLookup]
    );

    const canonicalHeaderGroups = useMemo(() => {
        const groupMap = new Map<string, CanonicalHeaderGroup>();
        mergedData.forEach((row) =>
            Object.keys(row).forEach((key) => {
                const canonicalKey = toCanonicalKey(key);
                if (!groupMap.has(canonicalKey))
                    groupMap.set(canonicalKey, { originals: [], display: key });
                const group = groupMap.get(canonicalKey)!;
                if (!group.originals.includes(key)) group.originals.push(key);

                // Prefer uppercase or specific display logic if needed
                if (key.length === 1 && key === key.toUpperCase()) group.display = key;
            })
        );
        return groupMap;
    }, [mergedData, toCanonicalKey]);

    const canonicalHeaders = useMemo<string[]>(
        () => Array.from(canonicalHeaderGroups.keys()),
        [canonicalHeaderGroups]
    );

    const getCellValue = useCallback(
        (row: CsvRow, canonical: string): unknown => {
            const group = canonicalHeaderGroups.get(canonical);
            if (!group) return undefined;
            for (const originalKey of group.originals) {
                const value = row[originalKey];
                if (value !== undefined) return value;
            }
            return undefined;
        },
        [canonicalHeaderGroups]
    );

    return {
        canonicalHeaderGroups,
        canonicalHeaders,
        getCellValue,
        internalColumnKeys,
    };
};
