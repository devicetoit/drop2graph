import { useEffect, useRef, useState } from "react";

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

/** ウィンドウ全体でファイルのドロップを受け付け、ドラッグ中かどうかを返す */
export const useFileDrop = (onDrop: (files: File[]) => void): boolean => {
  const [isDragging, setIsDragging] = useState(false);
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener(
      "dragover",
      (event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsDragging(true);
      },
      { signal }
    );
    window.addEventListener(
      "dragleave",
      (event) => {
        // relatedTarget が null になるのは、ウィンドウの外へ出たとき
        if (!event.relatedTarget) setIsDragging(false);
      },
      { signal }
    );
    window.addEventListener(
      "drop",
      (event) => {
        setIsDragging(false);
        if (!hasFiles(event)) return;
        event.preventDefault();
        onDropRef.current([...(event.dataTransfer?.files ?? [])]);
      },
      { signal }
    );
    return () => controller.abort();
  }, []);

  return isDragging;
};
