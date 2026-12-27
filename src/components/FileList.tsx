import { X } from "lucide-react";
import type { DataFile } from "../types";
import { SAMPLE_CREDIT } from "../lib/sampleFiles";
import { Button, IconButton } from "./ui";

interface FileListProps {
  files: DataFile[];
  isSample: boolean;
  onRename: (id: number, label: string) => void;
  onRemove: (ids: number[]) => void;
}

export const FileList = ({ files, isSample, onRename, onRemove }: FileListProps) => (
  <section>
    <div className="flex h-9 items-center justify-between">
      <h2 className="text-sm font-bold">{isSample ? "サンプルデータ" : "ファイル"}</h2>
      {files.length > 1 && (
        <Button variant="ghost" className="h-8 px-2 text-xs" onClick={() => onRemove(files.map((file) => file.id))}>
          すべて外す
        </Button>
      )}
    </div>
    <ul className="divide-y divide-rule border-y border-rule">
      {files.map((file) => (
        <li key={file.id} className="flex items-center gap-1 py-2">
          <div className="min-w-0 flex-1">
            <input
              aria-label={`${file.name} のラベル`}
              title="クリックしてラベルを編集"
              // 変更のたびに再集計が走るので、入力中ではなく確定時に反映する
              key={file.label}
              defaultValue={file.label}
              onBlur={(event) => {
                const label = event.target.value.trim();
                if (label && label !== file.label) onRename(file.id, label);
                else event.target.value = file.label;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
              }}
              className="h-8 w-full truncate rounded border border-transparent px-2 text-sm hover:border-edge focus:border-edge"
            />
            <p className="truncate px-2 text-xs text-ink-soft" title={file.name}>
              {file.name}（{file.rows.length.toLocaleString()}行）
            </p>
          </div>
          <IconButton label={`${file.name} を外す`} onClick={() => onRemove([file.id])}>
            <X className="size-4" />
          </IconButton>
        </li>
      ))}
    </ul>
    {isSample && (
      <p className="pt-2 text-xs text-ink-soft">
        <a href={SAMPLE_CREDIT.url} target="_blank" rel="noreferrer" className="underline hover:text-accent">
          {SAMPLE_CREDIT.text}
        </a>
      </p>
    )}
  </section>
);
