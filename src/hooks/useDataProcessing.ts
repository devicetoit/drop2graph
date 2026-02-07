import { useState, useCallback } from "react";
import Papa from "papaparse";
import { CsvRow } from "../types";

export const useDataProcessing = () => {
    const [fileNames, setFileNames] = useState<string[]>([]);
    const [fileLabels, setFileLabels] = useState<string[]>([]);
    const [mergedData, setMergedData] = useState<CsvRow[]>([]);
    const [nextFileId, setNextFileId] = useState<number>(1);
    const [parseErrorMessages, setParseErrorMessages] = useState<string[]>([]);

    const updateFileLabel = useCallback((index: number, value: string) => {
        setFileLabels((prev) => {
            const newLabels = [...prev];
            newLabels[index] = value;
            return newLabels;
        });
        const targetId = index + 1;
        setMergedData((prev) =>
            prev.map((row) =>
                (row.id_file as number) === targetId ? { ...row, label: value } : row
            )
        );
    }, []);

    const parseCsvFile = useCallback((file: File, fileId: number) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const parsed = Papa.parse<CsvRow>(text, {
                header: true,
                dynamicTyping: true,
                skipEmptyLines: true,
            });

            if (parsed.errors && parsed.errors.length) {
                setParseErrorMessages((prev) => [
                    ...prev,
                    ...parsed.errors.map((err) => `${file.name}: ${err.message} (row: ${err.row ?? "-"})`),
                ]);
            }

            const baseName = file.name.replace(/\.[^/.]+$/, "");
            const rowsWithIds = parsed.data.map((row) => ({
                id_file: fileId,
                label: baseName,
                ...row,
            }));

            setMergedData((prev) => [...prev, ...rowsWithIds]);
        };

        reader.onerror = () => {
            setParseErrorMessages((prev) => [...prev, `${file.name}: failed to read file`]);
        };

        reader.readAsText(file);
    }, []);

    const importCsvFiles = useCallback(
        (files: FileList) => {
            const existingNames = new Set(fileNames);
            const pendingFiles: File[] = [];
            const nextNames: string[] = [];
            const nextLabels: string[] = [];

            for (let i = 0; i < files.length; i++) {
                const f = files[i];
                if (existingNames.has(f.name)) continue;
                existingNames.add(f.name);
                pendingFiles.push(f);
                nextNames.push(f.name);
                nextLabels.push(f.name.replace(/\.[^/.]+$/, ""));
            }

            if (nextNames.length) setFileNames((prev) => [...prev, ...nextNames]);
            if (nextLabels.length) setFileLabels((prev) => [...prev, ...nextLabels]);

            let nextId = nextFileId;
            pendingFiles.forEach((file) => {
                parseCsvFile(file, nextId);
                nextId += 1;
            });

            if (nextId !== nextFileId) setNextFileId(nextId);
        },
        [fileNames, nextFileId, parseCsvFile]
    );

    const clearAllData = useCallback(() => {
        setFileNames([]);
        setFileLabels([]);
        setMergedData([]);
        setNextFileId(1);
        setParseErrorMessages([]);
    }, []);

    return {
        fileNames,
        setFileNames,
        fileLabels,
        setFileLabels,
        mergedData,
        setMergedData,
        parseErrorMessages,
        setParseErrorMessages,
        importCsvFiles,
        updateFileLabel,
        clearAllData,
    };
};
