import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../lib/utils";
import { IconButton } from "./ui";

const MIN_WIDTH = 220;
const MAX_WIDTH = 560;
const DEFAULT_WIDTH = 300;
const KEY_STEP = 16;

interface SidebarProps {
  /** md 未満の画面でのみ意味を持つ。md 以上では常に表示する */
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}

export const Sidebar = ({ isOpen, onClose, children }: SidebarProps) => {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const resizeTo = (next: number) =>
    setWidth(Math.round(Math.min(MAX_WIDTH, window.innerWidth / 2, Math.max(MIN_WIDTH, next))));

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    resizeTo(event.clientX - asideRef.current!.getBoundingClientRect().left);
  };
  const onSeparatorKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") resizeTo(width - KEY_STEP);
    if (event.key === "ArrowRight") resizeTo(width + KEY_STEP);
  };

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-30 bg-ink/40 md:hidden" onClick={onClose} />}
      <aside
        ref={asideRef}
        aria-label="データ"
        style={{ "--sidebar-width": `${width}px` } as React.CSSProperties}
        className={cn(
          "h-dvh shrink-0 flex-col bg-paper md:static md:flex md:w-(--sidebar-width)",
          isOpen ? "fixed inset-y-0 left-0 z-40 flex w-[min(20rem,88vw)]" : "hidden"
        )}
      >
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
          <img src="/favicon.svg" alt="" className="size-7" />
          <h1 className="flex-1 text-lg font-bold">Drop2Graph</h1>
          <IconButton ref={closeRef} label="閉じる" className="md:hidden" onClick={onClose}>
            <X className="size-5" />
          </IconButton>
        </div>
        {children}
      </aside>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="サイドバーの幅"
        aria-valuenow={width}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        tabIndex={0}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={onPointerMove}
        onKeyDown={onSeparatorKeyDown}
        onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
        className="hidden w-1.5 shrink-0 cursor-col-resize touch-none bg-rule transition-colors hover:bg-accent focus-visible:bg-accent md:block"
      />
    </>
  );
};
