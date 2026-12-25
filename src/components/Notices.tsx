import { CircleAlert, Info, X } from "lucide-react";
import type { Notice } from "../hooks/useDataFiles";
import { Button, IconButton } from "./ui";

export const Notices = ({ notices, onDismiss }: { notices: Notice[]; onDismiss: (id: number) => void }) => (
  <div aria-live="polite" className="max-h-40 shrink-0 space-y-1 overflow-y-auto empty:hidden">
    {notices.map(({ id, tone, text, undo }) => (
      <div key={id} className="flex items-center gap-2 rounded border border-rule bg-paper pl-3 text-sm">
        {tone === "error" ? (
          <CircleAlert className="size-4 shrink-0 text-danger" aria-label="エラー" />
        ) : (
          <Info className="size-4 shrink-0 text-accent" aria-hidden />
        )}
        <p className="min-w-0 flex-1 py-2 break-words">{text}</p>
        {undo && (
          <Button variant="ghost" className="h-8 px-2 font-bold text-accent" onClick={undo}>
            元に戻す
          </Button>
        )}
        <IconButton label="通知を閉じる" onClick={() => onDismiss(id)}>
          <X className="size-4" />
        </IconButton>
      </div>
    ))}
  </div>
);
