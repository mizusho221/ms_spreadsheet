# MS Spreadsheet — AI搭載 表計算ソフト

**Zed × GitHub Desktop × Google AI (Gemini)** をつないでバイブコーディングで育てる、ブラウザ動作の表計算Webアプリです。

## 主な機能

- **表計算グリッド**: セルの選択・ドラッグ範囲選択、列幅リサイズ、キーボード移動（矢印キー / Tab / Enter / F2）、日本語IME変換対応
- **数式エンジン**: `SUM`, `AVERAGE`, `COUNT`, `COUNTA`, `MIN`, `MAX`, `IF`, `ROUND`, `ABS`, `SQRT`, `CONCAT`, `LEN`, `UPPER`, `LOWER`, `TODAY`, `NOW`、四則演算・比較演算・循環参照検出
- **編集 & 書式設定**: 元に戻す/やり直し (`Ctrl+Z` / `Ctrl+Y`)、Excel互換のコピー&ペースト (`Ctrl+C` / `Ctrl+X` / `Ctrl+V`)、太字/斜体、配置、表示形式（通貨 `¥`・パーセント `%`・数値）、背景色
- **CSV入出力**: 文字化けしない UTF-8 BOM 付き CSV エクスポート & インポート
- **Google AI (Gemini) アシスタント**: 自然言語で「表の生成」「数式の入力」「売上分析」を実行（変更は `Ctrl+Z` で元に戻せます）
- **アプリ内機能ガイド**: ヘッダー右上の「使い方」ボタンからショートカットや関数一覧を確認可能

---

## セキュリティについて（APIキーの取り扱い）

この公開リポジトリには **APIキーやパスワードは一切含まれていません**。
Google AI (Gemini) 機能を使う際は、各利用者が画面右上の「設定」から自分の API キーを入力してください（キーは利用者のブラウザ内 `localStorage` にのみ保存され、リポジトリには保存されません）。

---

## セットアップ & 起動方法（ローカル開発）

### 1. 依存パッケージのインストール & 起動

Zedのターミナル（またはコマンドプロンプト）で以下を実行します：

```bash
npm install
npm run dev
```

ブラウザで `http://localhost:5173` を開きます。

### 2. Google AI (Gemini) APIキーの設定

- **方法A（アプリ画面から設定・推奨）**:
  アプリ右上の **「設定」**（または「Google AI 未設定」バッジ）をクリックし、[Google AI Studio](https://aistudio.google.com/apikey) で取得したAPIキーを入力して保存します。
- **方法B（`.env.local` ファイルで設定）**:
  `.env.example` をコピーして `.env.local` を作成し、`VITE_GEMINI_API_KEY=あなたのキー` を記入します（`.env.local` は `.gitignore` により GitHub に送信されません）。

---

## GitHub Pages での公開方法

`.github/workflows/deploy.yml` を同梱しています。
GitHub のリポジトリページで **Settings → Pages → Source: `GitHub Actions`** を選ぶと、`main` ブランチへのプッシュごとに自動で公開URLが更新されます。

---

## Zed × GitHub Desktop × Google AI 連携（バイブコーディングの流れ）

1. **Zed でコーディング & 起動**:
   - `.zed/settings.json`（TypeScriptの自動整形・タブ幅設定）と `.zed/tasks.json`（`npm run dev` / `npm run build` / `tsc --noEmit`）を設定済みです。
2. **GitHub Desktop で変更を管理**:
   - このリポジトリは `mizusho221/ms_spreadsheet` に接続済みです。
   - `.gitignore` により `node_modules/` や `.env.local` は自動除外されるため、安心してGitHub Desktopで差分確認・コミット・Pushできます。
3. **Google AI (Gemini) でアプリ内データ処理**:
   - 表計算アプリ内の右パネルから Gemini API と連携し、スプレッドシート上のデータを直接AIに作らせたり分析させたりできます。
