import { parseCsvBuffer, type ParsedCsv } from "./csv";

type WorkerReply = { ok: true; result: ParsedCsv } | { ok: false };

/** 主スレッドで解析する（Worker が使えない環境や、起動に失敗したとき用） */
const parseOnMainThread = async (file: File) => parseCsvBuffer(await file.arrayBuffer());

/**
 * ファイルを読み込み、Web Worker 上で解析する。
 * Worker が使えない・起動できない場合は主スレッドで解析する。
 */
export const parseCsvFile = async (file: File): Promise<ParsedCsv> => {
  if (typeof Worker === "undefined") return parseOnMainThread(file);

  const buffer = await file.arrayBuffer();
  return new Promise<ParsedCsv>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./csv.worker.ts", import.meta.url), { type: "module" });
    } catch {
      parseOnMainThread(file).then(resolve, reject);
      return;
    }
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      worker.terminate();
      if (event.data.ok) resolve(event.data.result);
      else reject(new Error("CSV の解析に失敗しました"));
    };
    worker.onerror = (event) => {
      // Worker のスクリプト自体を読み込めなかった場合などは、主スレッドでやり直す
      event.preventDefault();
      worker.terminate();
      parseOnMainThread(file).then(resolve, reject);
    };
    worker.postMessage(buffer, [buffer]);
  });
};
