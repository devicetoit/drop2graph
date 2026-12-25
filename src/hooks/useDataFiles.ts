import { useRef, useState } from "react";
import type { DataFile } from "../types";
import { decodeText, parseCsv } from "../lib/csv";
import { SAMPLE_FILES } from "../lib/sampleFiles";

export interface Notice {
  id: number;
  tone: "info" | "error";
  text: string;
  undo?: () => void;
}

interface FilesState {
  files: DataFile[];
  isSample: boolean;
}

const SAMPLE_STATE: FilesState = { files: SAMPLE_FILES, isSample: true };

export const useDataFiles = () => {
  const [{ files, isSample }, setState] = useState<FilesState>(SAMPLE_STATE);
  const [notices, setNotices] = useState<Notice[]>([]);
  const nextFileId = useRef(1);
  const nextNoticeId = useRef(1);
  /** 読み込み中のファイル名。連続してドロップされたときの重複を防ぐ */
  const pendingNames = useRef(new Set<string>());

  const addNotice = (notice: Omit<Notice, "id">) => {
    const id = nextNoticeId.current++;
    setNotices((prev) => [...prev, { ...notice, id }]);
  };

  const importFiles = async (selected: File[]) => {
    setNotices([]);
    const known = new Set(pendingNames.current);
    if (!isSample) files.forEach((file) => known.add(file.name));

    const accepted: { file: File; id: number }[] = [];
    for (const file of selected) {
      if (known.has(file.name)) {
        addNotice({ tone: "info", text: `${file.name} は読み込み済みのため、スキップしました。` });
      } else if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
        addNotice({ tone: "error", text: `${file.name} は読み込めません。CSV・TSV・TXTファイルを選んでください。` });
      } else {
        known.add(file.name);
        pendingNames.current.add(file.name);
        accepted.push({ file, id: nextFileId.current++ });
      }
    }

    const loaded = await Promise.all(
      accepted.map(async ({ file, id }): Promise<DataFile | null> => {
        try {
          const { fields, rows, warnings } = parseCsv(decodeText(await file.arrayBuffer()));
          warnings.forEach((text) => addNotice({ tone: "error", text: `${file.name}: ${text}` }));
          if (!rows.length) {
            addNotice({ tone: "error", text: `${file.name} にデータ行がありません。1行目を列名、2行目以降をデータにしてください。` });
            return null;
          }
          return { id, name: file.name, label: file.name.replace(/\.[^.]+$/, ""), fields, rows };
        } catch {
          addNotice({ tone: "error", text: `${file.name} を開けませんでした。ほかのアプリで使用中でないか確認してください。` });
          return null;
        } finally {
          pendingNames.current.delete(file.name);
        }
      })
    );

    const added = loaded.filter((file) => file !== null);
    if (added.length) {
      setState((prev) => ({ files: [...(prev.isSample ? [] : prev.files), ...added], isSample: false }));
    }
    return added.length > 0;
  };

  const restore = (removed: DataFile[]) => {
    setNotices([]);
    setState((prev) => {
      const current = prev.isSample ? [] : prev.files;
      const names = new Set(current.map((file) => file.name));
      const missing = removed.filter((file) => !names.has(file.name));
      return { files: [...current, ...missing].sort((a, b) => a.id - b.id), isSample: false };
    });
  };

  const removeFiles = (ids: number[]) => {
    const removed = files.filter((file) => ids.includes(file.id));
    setState({ files: files.filter((file) => !ids.includes(file.id)), isSample });
    setNotices([]);
    if (isSample) return;
    addNotice({
      tone: "info",
      text: removed.length === 1 ? `${removed[0].name} を外しました。` : `${removed.length}件のファイルを外しました。`,
      undo: () => restore(removed),
    });
  };

  const renameFile = (id: number, label: string) =>
    setState((prev) => ({
      ...prev,
      files: prev.files.map((file) => (file.id === id ? { ...file, label } : file)),
    }));

  return {
    files,
    isSample,
    notices,
    addNotice,
    dismissNotice: (id: number) => setNotices((prev) => prev.filter((notice) => notice.id !== id)),
    importFiles,
    removeFiles,
    renameFile,
    showSample: () => setState(SAMPLE_STATE),
  };
};
