# Drop2Graph

CSV をドラッグ＆ドロップして、フィルタやピボット、Plotly での可視化を行う React + Vite + TypeScript アプリです。

## 機能
- CSV のドラッグ＆ドロップ取り込み（複数可）
- 軸（X/Y）と凡例列の選択
- 任意列でのフィルタ（ドロップダウン）
- ピボット結果の表表示とグラフ表示（タブ切替）
- ピボット表の内容をクリップボードへコピー

## 必要環境
- Node.js（LTS 推奨）
- npm または yarn

## セットアップ
```bash
git clone <REPO_URL>
cd drop2graph
npm install
```

## 使い方
1. 開発サーバを起動: `npm run dev`
2. ブラウザで表示された画面に、CSV ファイルをドラッグ＆ドロップします。
3. 左側の Axis 設定で X/Y を選択、必要に応じて Legend を選択します。
4. Filters で列ごとの値を選ぶと即時に絞り込みされます。Clear で解除できます。
5. 右側のタブで chart / table を切り替え、ピボットのグラフまたは表を確認します。
6. 「Copy Pivot Table」で表の内容をタブ区切りテキストとしてコピーできます。

## CSV の前提
- 1 行目はヘッダー行（列名）である必要があります。
- 数値列は自動認識して X/Y の初期候補に使用します。
- 内部的に `id_file`（取り込み元ファイル ID）と `label`（ファイル名ベース）を各行へ付与します。
- 解析時にエラーがあれば、左のサイドバーに「CSV Parse Errors」として表示します。

## スクリプト
- `npm run dev`: 開発サーバ起動
- `npm run build`: 本番ビルド
- `npm run preview`: ビルド結果のプレビュー
- `npm run lint`: ESLint によるチェック

## 使用技術
- React / TypeScript / Vite
- Plotly.js
- PapaParse

## ライセンス
MIT License

