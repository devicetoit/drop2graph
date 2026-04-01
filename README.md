# Drop2Graph

ブラウザで CSV をドラッグ＆ドロップして、フィルタ・ピボット・グラフ化までを手早く行えるシンプルな可視化ツールです。React + Vite + TypeScript で実装し、描画は Plotly、CSV 解析は PapaParse を利用しています。

## 主な機能
- CSV のドラッグ＆ドロップ／ファイル選択での取り込み（複数可、同名は自動スキップ）
- 軸の選択（X / Y）と凡例（Legend）で系列を分割して表示
- 列ごとのフィルタ（ユニーク値から選択、Clear で一括解除）
- ピボット表の生成とコピー（TSV としてクリップボードへ）
- Plotly によるレスポンシブなチャート表示（lines + markers）
- 取り込み時のエラー表示（CSV Parse Errors）
- 自動付与列：`id_file`（読み込み順のID）、`label`（ファイル名ベース。Files リストで編集可能）

## 必要要件
- Node.js（LTS 推奨）
- npm（またはお好みで yarn/pnpm）

## セットアップ
```bash
git clone <REPO_URL>
cd drop2graph
npm install
```

## 起動方法
```bash
npm run dev
```
ブラウザで表示されたページに、CSV をドロップするか「Upload CSV」ボタンから選択してください。

## 使い方
1. CSV を読み込む（ドラッグ＆ドロップまたは Upload CSV）。同名ファイルは2回目以降スキップされます。
2. 左側の Files で読み込み済みファイルを確認。`label` はインラインで編集できます（各行の `label` に反映）。
3. Filters で任意の列を選び、値を指定して絞り込みます。`Clear Filters` で一括解除できます。
4. Axes で `X` と `Y`、必要に応じて `Legend` を選択します。Legend を空にすると単一系列で表示します。
5. 上部タブで `chart`（グラフ）と `table`（ピボット表）を切り替えられます。
6. `Copy Pivot Table` を押すと、ピボット表を TSV 形式でクリップボードにコピーできます。

### サイドバーのリサイズ
- 画面幅が `md` 以上のとき、サイドバーとメインの間にある縦の仕切りをドラッグしてサイドバー幅を変更できます。
  - 最小幅は約 200px、最大幅は画面に応じて制限されます。

## CSV の仕様・注意
- 1 行目はヘッダー行が必須です。
- 解析は PapaParse の `header: true`, `dynamicTyping: true`, `skipEmptyLines: true` 設定で行います。
- 数値として解釈できる列は数値型になり、欠損は空文字として扱われます。
- 取り込み時に各行へ `id_file` と `label` が追加されます。
- パースエラーがある場合は、画面左にファイル名と行番号付きで表示されます（CSV Parse Errors）。
- 文字コードは UTF-8（BOM 無し）を推奨します。

### 列名の同一視（大文字・小文字）
- `x` と `X`、`y` と `Y` は同じ列として扱います（軸・フィルタ・ピボットすべてで統一）。
- 一方で、`id` と `Id` は別の列として扱います（例: `id`=一意番号、`Id`=ドレイン電流）。
- 対象となる列は `src/App.tsx` 内の `caseInsensitiveKeys` セットで調整できます。

### 別名（エイリアス）での同一視
- `src/App.tsx` 内の `customEquivalenceGroups` に列名グループを配列で追加すると、同じ列として扱います。
  - 例: `["category", "C"]` を追加すると、`category` と `C` が同一列になります。

## サンプルデータ
- `public/data1.csv`
- `public/data2.csv`

## スクリプト
- `npm run dev`: 開発サーバ起動
- `npm run build`: ビルド
- `npm run preview`: ビルド成果物のローカルプレビュー
- `npm run lint`: ESLint によるチェック

## 技術スタック
- React / TypeScript / Vite / Tailwind CSS
- Plotly.js（`react-plotly.js`）
- PapaParse

## ディレクトリ構成（抜粋）
- `src/App.tsx`: 主要ロジック（CSV 取り込み、フィルタ、軸設定、ピボット生成、Plotly 描画）
- `public/`: 画像やサンプル CSV などの静的ファイル

## よくある質問・トラブルシュート
- 大きな CSV を読み込むとブラウザのメモリを多く消費します。必要に応じて分割してください。
- 列名の差異がある複数 CSV を取り込むと、内部で列の和集合を取り、存在しないセルは空で埋まります。
- 同名ファイルは重複取り込みを防ぐためスキップされます。再読み込みしたい場合はファイル名を変更してください。

## ライセンス
MIT License
