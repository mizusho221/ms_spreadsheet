import React, { useRef } from "react";
import type { CellAlign, CellStyle, NumberFormat } from "../types/spreadsheet";
import {
  DownloadIcon,
  HelpCircleIcon,
  RedoIcon,
  SettingsIcon,
  SparklesIcon,
  TableIcon,
  TrashIcon,
  UndoIcon,
  UploadIcon,
} from "./Icons";

interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  activeStyle: CellStyle;
  onToggleStyle: (patch: Partial<CellStyle>) => void;
  onClearSelection: () => void;
  onMergeCells: () => void;
  onFillSelection: () => void;
  onShare: () => void;
  shareActive: boolean;
  onOpenSessions: () => void;
  onNewSheet: () => void;
  onLoadSample: () => void;
  onImportCsv: (file: File) => void;
  onExportCsv: () => void;
  aiPanelOpen: boolean;
  onToggleAiPanel: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  hasApiKey: boolean;
}

const BG_SWATCHES = [
  { label: "なし", value: "" },
  { label: "ブルー", value: "#e8f0fe" },
  { label: "グリーン", value: "#e6f4ea" },
  { label: "イエロー", value: "#fef7e0" },
  { label: "レッド", value: "#fce8e6" },
  { label: "グレー", value: "#f1f5f9" },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  activeStyle,
  onToggleStyle,
  onClearSelection,
  onMergeCells,
  onFillSelection,
  onShare,
  shareActive,
  onOpenSessions,
  onNewSheet,
  onLoadSample,
  onImportCsv,
  onExportCsv,
  aiPanelOpen,
  onToggleAiPanel,
  onOpenSettings,
  onOpenHelp,
  hasApiKey,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportCsv(file);
      e.target.value = "";
    }
  };

  return (
    <header className="app-header">
      <div className="header-top">
        <div className="brand">
          <div className="brand-icon">
            <TableIcon size={18} />
          </div>
          <div className="brand-text">
            <span className="brand-title">MS Spreadsheet</span>
            <span className="brand-subtitle">
              Zed × GitHub Desktop × Google AI
            </span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className={`status-pill ${hasApiKey ? "connected" : "disconnected"}`}
            onClick={onOpenSettings}
            title="Google AI (Gemini) APIキーと連携設定を開く"
          >
            <span className="status-dot" />
            {hasApiKey ? "Google AI 接続済み" : "Google AI 未設定"}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onOpenHelp}
            title="機能一覧・ショートカット・対応関数の説明を開く"
          >
            <HelpCircleIcon size={15} />
            <span>使い方</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onOpenSettings}
            title="AI・環境設定"
          >
            <SettingsIcon size={15} />
            <span>設定</span>
          </button>

          <button
            type="button"
            className={`btn ${aiPanelOpen ? "btn-primary" : "btn-secondary"}`}
            onClick={onToggleAiPanel}
            title="Google AIアシスタントパネルを切り替え"
          >
            <SparklesIcon size={15} />
            <span>AIアシスタント</span>
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-group">
          <button type="button" className="tool-btn" onClick={onOpenSessions}>保存セッション</button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button type="button" className="tool-btn" onClick={onShare}>
            {shareActive ? "共有リンクをコピー" : "共有"}
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button type="button" className="tool-btn" onClick={onMergeCells}>セル結合</button>
          <button type="button" className="tool-btn" onClick={onFillSelection}>オートフィル</button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className="tool-btn"
            onClick={onNewSheet}
            title="シートを新規作成（クリア）"
          >
            新規
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={onLoadSample}
            title="サンプル売上表を読み込む"
          >
            サンプル
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => fileInputRef.current?.click()}
            title="CSVファイルを読み込む"
          >
            <UploadIcon size={14} />
            <span>CSV読込</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="tool-btn"
            onClick={onExportCsv}
            title="CSVファイルとして保存"
          >
            <DownloadIcon size={14} />
            <span>CSV出力</span>
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className="tool-btn icon-only"
            disabled={!canUndo}
            onClick={onUndo}
            title="元に戻す (Ctrl+Z)"
          >
            <UndoIcon size={15} />
          </button>
          <button
            type="button"
            className="tool-btn icon-only"
            disabled={!canRedo}
            onClick={onRedo}
            title="やり直し (Ctrl+Y)"
          >
            <RedoIcon size={15} />
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className={`tool-btn icon-only format-b ${activeStyle.bold ? "active" : ""}`}
            onClick={() => onToggleStyle({ bold: !activeStyle.bold })}
            title="太字 (Ctrl+B)"
          >
            B
          </button>
          <button
            type="button"
            className={`tool-btn icon-only format-i ${activeStyle.italic ? "active" : ""}`}
            onClick={() => onToggleStyle({ italic: !activeStyle.italic })}
            title="斜体 (Ctrl+I)"
          >
            I
          </button>

          <select
            className="tool-select"
            value={activeStyle.align ?? "left"}
            onChange={(e) =>
              onToggleStyle({ align: e.target.value as CellAlign })
            }
            title="文字の配置"
          >
            <option value="left">左揃え</option>
            <option value="center">中央揃え</option>
            <option value="right">右揃え</option>
          </select>

          <select
            className="tool-select"
            value={activeStyle.numberFormat ?? "auto"}
            onChange={(e) =>
              onToggleStyle({ numberFormat: e.target.value as NumberFormat })
            }
            title="数値の表示形式"
          >
            <option value="auto">自動</option>
            <option value="currency">¥ 通貨</option>
            <option value="percent">% パーセント</option>
            <option value="number">1,234 数値</option>
          </select>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <span className="swatch-label">背景:</span>
          {BG_SWATCHES.map((swatch) => (
            <button
              key={swatch.label}
              type="button"
              className={`color-swatch ${(activeStyle.bgColor ?? "") === swatch.value ? "active" : ""}`}
              style={{ backgroundColor: swatch.value || "#ffffff" }}
              title={`背景色: ${swatch.label}`}
              onClick={() =>
                onToggleStyle({ bgColor: swatch.value || undefined })
              }
            >
              {swatch.value === "" ? "×" : ""}
            </button>
          ))}
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className="tool-btn"
            onClick={onClearSelection}
            title="選択範囲の値をクリア (Delete)"
          >
            <TrashIcon size={14} />
            <span>クリア</span>
          </button>
        </div>
      </div>
    </header>
  );
};
