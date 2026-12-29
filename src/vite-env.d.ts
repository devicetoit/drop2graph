/// <reference types="vite/client" />

declare module "plotly.js-basic-dist-min" {
  import type { Config, Data, Layout } from "plotly.js";

  /** basic 版（散布図・棒グラフ・円グラフ）で使う関数だけを宣言する */
  const Plotly: {
    react(root: HTMLElement, data: Data[], layout?: Partial<Layout>, config?: Partial<Config>): Promise<HTMLElement>;
    purge(root: HTMLElement): void;
  };
  export default Plotly;
}
