/// <reference lib="webworker" />
import { parseCsvBuffer } from "./csv";

// CSV の文字コード判別と解析を画面とは別のスレッドで行い、大きいファイルでも画面が固まらないようにする
self.onmessage = (event: MessageEvent<ArrayBuffer>) => {
  try {
    self.postMessage({ ok: true, result: parseCsvBuffer(event.data) });
  } catch {
    self.postMessage({ ok: false });
  }
};
