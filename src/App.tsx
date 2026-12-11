import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AiAssistantPanel } from "./components/AiAssistantPanel";
import { FormulaBar } from "./components/FormulaBar";
import { HelpModal } from "./components/HelpModal";
import { SavedSessionsModal } from "./components/SavedSessionsModal";
import { SettingsModal } from "./components/SettingsModal";
import { SpreadsheetGrid } from "./components/SpreadsheetGrid";
import { Toolbar } from "./components/Toolbar";
import {
  coordToAddress,
  evaluateSheet,
  formatRangeLabel,
  normalizeRange,
  parseRangeString,
} from "./engine/formula";
import {
  askGeminiSpreadsheet,
  getEffectiveGeminiApiKey,
  getStoredGeminiModel,
  saveGeminiApiKey,
  saveGeminiModel,
} from "./services/gemini";
import type {
  CellCoord,
  CellStyle,
  ChatMessage,
  SelectionRange,
  SheetData,
  SavedSession,
} from "./types/spreadsheet";
import { exportSheetToCsv, parseCsvToSheet } from "./utils/csv";
import { createSampleSalesSheet } from "./utils/sampleData";
import { createSharedSheet, loadSharedSheet, saveSharedSheet, subscribeSharedSheet } from "./services/sharedSheets";

const STORAGE_KEY_SHEET = "ms_spreadsheet_sheet_v1";
const STORAGE_KEY_WIDTHS = "ms_spreadsheet_col_widths_v1";
const STORAGE_KEY_SESSIONS = "ms_spreadsheet_saved_sessions_v1";
const INITIAL_ROWS = 50;
const INITIAL_COLS = 26;
const MAX_HISTORY = 50;

function loadInitialSheet(): SheetData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_SHEET);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") {
        return parsed as SheetData;
      }
    }
  } catch {
    // fallback to sample
  }
  return createSampleSalesSheet();
}

function loadInitialWidths(): Record<number, number> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_WIDTHS);
    if (saved) {
      return JSON.parse(saved) as Record<number, number>;
    }
  } catch {
    // ignore
  }
  return {
    0: 170,
    1: 110,
    2: 110,
    3: 95,
    4: 125,
    5: 110,
  };
}

function loadSavedSessions(): SavedSession[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedSession =>
      item && typeof item.id === "string" && typeof item.name === "string" &&
      typeof item.updatedAt === "number" && typeof item.rows === "number" &&
      typeof item.cols === "number" && item.sheet && typeof item.sheet === "object" &&
      item.colWidths && typeof item.colWidths === "object",
    );
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const [sheet, setSheet] = useState<SheetData>(loadInitialSheet);
  const [history, setHistory] = useState<SheetData[]>([]);
  const [redoStack, setRedoStack] = useState<SheetData[]>([]);
  const [rows, setRows] = useState(INITIAL_ROWS);
  const [cols, setCols] = useState(INITIAL_COLS);
  const [colWidths, setColWidths] =
    useState<Record<number, number>>(loadInitialWidths);

  const [activeCell, setActiveCell] = useState<CellCoord>({ row: 0, col: 0 });
  const [selection, setSelection] = useState<SelectionRange>({
    start: { row: 0, col: 0 },
    end: { row: 0, col: 0 },
  });

  const [aiPanelOpen, setAiPanelOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [apiKey, setApiKey] = useState(() => getEffectiveGeminiApiKey());
  const [model, setModel] = useState(() => getStoredGeminiModel());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [shareId, setShareId] = useState<string | null>(null);
  const [shareError, setShareError] = useState("");
  const [savedSessions, setSavedSessions] = useState<SavedSession[]>(loadSavedSessions);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [sessionsError, setSessionsError] = useState("");
  const sheetRef = React.useRef(sheet);
  sheetRef.current = sheet;

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("share");
    if (!id) return;
    let mounted = true;
    void loadSharedSheet(id).then((shared) => {
      if (!mounted) return;
      setSheet(shared);
      setShareId(id);
    }).catch((error) => {
      setShareError(error instanceof Error ? error.message : "共有シートを読み込めませんでした。");
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!shareId) return;
    const socket = subscribeSharedSheet(shareId, (remote) => {
      if (JSON.stringify(sheetRef.current) !== JSON.stringify(remote)) setSheet(remote);
    });
    return () => socket.close();
  }, [shareId]);

  useEffect(() => {
    if (!shareId) return;
    const timer = window.setTimeout(() => {
      void saveSharedSheet(shareId, sheet).catch((error) => {
        setShareError(error instanceof Error ? error.message : "共有シートを保存できませんでした。");
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [sheet, shareId]);

  const handleShare = useCallback(async () => {
    try {
      setShareError("");
      const id = shareId ?? await createSharedSheet(sheet);
      setShareId(id);
      const url = new URL(window.location.href);
      url.searchParams.set("share", id);
      window.history.replaceState(null, "", url.toString());
      try {
        await navigator.clipboard.writeText(url.toString());
      } catch {
        window.prompt("この共有URLをコピーしてください", url.toString());
      }
    } catch (error) {
      setShareError(error instanceof Error ? error.message : "共有URLを作成できませんでした。");
    }
  }, [shareId, sheet]);

  const evaluated = useMemo(() => evaluateSheet(sheet), [sheet]);

  useEffect(() => {
    if (shareId || new URLSearchParams(window.location.search).has("share")) return;
    try {
      localStorage.setItem(STORAGE_KEY_SHEET, JSON.stringify(sheet));
    } catch {
      // ignore quota errors
    }
  }, [sheet, shareId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_WIDTHS, JSON.stringify(colWidths));
    } catch {
      // ignore
    }
  }, [colWidths]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(savedSessions));
      setSessionsError("");
    } catch {
      setSessionsError("保存容量が不足しているため、セッションを保存できませんでした。");
    }
  }, [savedSessions]);

  const handleSaveSession = useCallback((name: string) => {
    const now = Date.now();
    const session: SavedSession = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `session_${now}`,
      name,
      sheet: JSON.parse(JSON.stringify(sheet)) as SheetData,
      rows,
      cols,
      colWidths: { ...colWidths },
      updatedAt: now,
    };
    setSavedSessions((previous) => [session, ...previous]);
  }, [sheet, rows, cols, colWidths]);

  const handleOverwriteSession = useCallback((id: string) => {
    const now = Date.now();
    setSavedSessions((previous) => previous.map((session) => session.id === id ? {
      ...session,
      sheet: JSON.parse(JSON.stringify(sheet)) as SheetData,
      rows,
      cols,
      colWidths: { ...colWidths },
      updatedAt: now,
    } : session));
  }, [sheet, rows, cols, colWidths]);

  const handleLoadSession = useCallback((session: SavedSession) => {
    setSheet(session.sheet);
    setRows(session.rows);
    setCols(session.cols);
    setColWidths(session.colWidths);
    setHistory([]);
    setRedoStack([]);
    setShareId(null);
    setShareError("");
    const url = new URL(window.location.href);
    url.searchParams.delete("share");
    window.history.replaceState(null, "", url.toString());
    setSessionsOpen(false);
  }, []);

  const applySheetChange = useCallback(
    (updater: (prev: SheetData) => SheetData) => {
      setSheet((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setHistory((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
        setRedoStack([]);
        return next;
      });
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setSheet((current) => {
        setRedoStack((r) => [...r, current]);
        return previous;
      });
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setSheet((current) => {
        setHistory((h) => [...h, current]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const handleSelectRange = useCallback(
    (range: SelectionRange, active: CellCoord) => {
      setSelection(range);
      setActiveCell(active);
    },
    [],
  );

  const handleCommitCell = useCallback(
    (coord: CellCoord, rawValue: string) => {
      const addr = coordToAddress(coord);
      applySheetChange((prev) => {
        const existing = prev[addr];
        if ((existing?.raw ?? "") === rawValue) return prev;
        const next = { ...prev };
        if (rawValue === "" && !existing?.style) {
          delete next[addr];
        } else {
          next[addr] = {
            ...existing,
            raw: rawValue,
          };
        }
        return next;
      });
    },
    [applySheetChange],
  );

  const handleClearSelection = useCallback(() => {
    const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
    applySheetChange((prev) => {
      const next = { ...prev };
      let changed = false;
      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          const addr = coordToAddress({ row: r, col: c });
          if (next[addr]) {
            if (next[addr].style) {
              next[addr] = { ...next[addr], raw: "" };
            } else {
              delete next[addr];
            }
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [selection, applySheetChange]);

  const handleMergeCells = useCallback(() => {
    const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
    const anchor = coordToAddress({ row: minRow, col: minCol });
    if (minRow === maxRow && minCol === maxCol) {
      if (!sheet[anchor]?.style?.colSpan && !sheet[anchor]?.style?.rowSpan) return;
      applySheetChange((prev) => {
        const next = { ...prev };
        const cell = next[anchor];
        if (cell) {
          const style = { ...cell.style };
          delete style.colSpan;
          delete style.rowSpan;
          next[anchor] = { ...cell, style };
        }
        return next;
      });
      return;
    }
    applySheetChange((prev) => {
      const next = { ...prev };
      for (let r = minRow; r <= maxRow; r++) for (let c = minCol; c <= maxCol; c++) {
        const addr = coordToAddress({ row: r, col: c });
        if (addr !== anchor) delete next[addr];
      }
      const current = next[anchor] ?? { raw: "" };
      next[anchor] = { ...current, style: { ...current.style, rowSpan: maxRow - minRow + 1, colSpan: maxCol - minCol + 1 } };
      return next;
    });
  }, [selection, sheet, applySheetChange]);

  const handleFillSelection = useCallback(() => {
    const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
    applySheetChange((prev) => {
      const next = { ...prev };
      const height = maxRow - minRow + 1;
      const width = maxCol - minCol + 1;
      for (let r = minRow; r <= maxRow; r++) for (let c = minCol; c <= maxCol; c++) {
        if (r === minRow && c === minCol) continue;
        const source = height > 1 && width === 1
          ? prev[coordToAddress({ row: minRow + ((r - minRow) % Math.min(2, height)), col: c })]
          : prev[coordToAddress({ row: r, col: minCol + ((c - minCol) % Math.min(2, width)) })];
        const addr = coordToAddress({ row: r, col: c });
        if (source) next[addr] = { ...source };
        else delete next[addr];
      }
      return next;
    });
  }, [selection, applySheetChange]);

  const handleToggleStyle = useCallback(
    (patch: Partial<CellStyle>) => {
      const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
      applySheetChange((prev) => {
        const next = { ...prev };
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            const addr = coordToAddress({ row: r, col: c });
            const existing = next[addr] ?? { raw: "" };
            const mergedStyle: CellStyle = {
              ...existing.style,
              ...patch,
            };
            if (patch.bgColor === undefined && "bgColor" in patch) {
              delete mergedStyle.bgColor;
            }
            next[addr] = {
              ...existing,
              style: mergedStyle,
            };
          }
        }
        return next;
      });
    },
    [selection, applySheetChange],
  );

  const handleResizeColumn = useCallback((colIndex: number, width: number) => {
    setColWidths((prev) => ({
      ...prev,
      [colIndex]: width,
    }));
  }, []);

  const handleNewSheet = useCallback(() => {
    applySheetChange(() => ({}));
    setRows(INITIAL_ROWS);
    setCols(INITIAL_COLS);
    setActiveCell({ row: 0, col: 0 });
    setSelection({ start: { row: 0, col: 0 }, end: { row: 0, col: 0 } });
  }, [applySheetChange]);

  const handleLoadSample = useCallback(() => {
    applySheetChange(() => createSampleSalesSheet());
    setActiveCell({ row: 0, col: 0 });
    setSelection({ start: { row: 0, col: 0 }, end: { row: 0, col: 0 } });
  }, [applySheetChange]);

  const handleImportCsv = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        const parsed = parseCsvToSheet(text);
        applySheetChange(() => parsed.sheet);
        setRows(parsed.rows);
        setCols(parsed.cols);
        setActiveCell({ row: 0, col: 0 });
        setSelection({ start: { row: 0, col: 0 }, end: { row: 0, col: 0 } });
      };
      reader.readAsText(file, "utf-8");
    },
    [applySheetChange],
  );

  const handleExportCsv = useCallback(() => {
    const csv = exportSheetToCsv(sheet, evaluated, false);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spreadsheet_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [sheet, evaluated]);

  useEffect(() => {
    const isInputFocused = () => {
      const tag = document.activeElement?.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (isInputFocused()) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      } else if (key === "b") {
        e.preventDefault();
        const activeAddr = coordToAddress(activeCell);
        handleToggleStyle({ bold: !sheet[activeAddr]?.style?.bold });
      } else if (key === "i") {
        e.preventDefault();
        const activeAddr = coordToAddress(activeCell);
        handleToggleStyle({ italic: !sheet[activeAddr]?.style?.italic });
      } else if (key === "c" || key === "x") {
        e.preventDefault();
        const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
        const lines: string[] = [];
        for (let r = minRow; r <= maxRow; r++) {
          const rowVals: string[] = [];
          for (let c = minCol; c <= maxCol; c++) {
            const addr = coordToAddress({ row: r, col: c });
            rowVals.push(sheet[addr]?.raw ?? "");
          }
          lines.push(rowVals.join("\t"));
        }
        navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
        if (key === "x") {
          handleClearSelection();
        }
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (isInputFocused()) return;
      const text = e.clipboardData?.getData("text/plain");
      if (!text) return;
      e.preventDefault();

      const rowsData = text
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .split("\n");
      if (rowsData.length > 0 && rowsData[rowsData.length - 1] === "") {
        rowsData.pop();
      }

      applySheetChange((prev) => {
        const next = { ...prev };
        rowsData.forEach((line, rOffset) => {
          const cells = line.split("\t");
          cells.forEach((val, cOffset) => {
            const targetRow = activeCell.row + rOffset;
            const targetCol = activeCell.col + cOffset;
            if (targetRow < rows && targetCol < cols) {
              const addr = coordToAddress({ row: targetRow, col: targetCol });
              if (val === "" && !next[addr]?.style) {
                delete next[addr];
              } else {
                next[addr] = { ...next[addr], raw: val };
              }
            }
          });
        });
        return next;
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("paste", handlePaste);
    };
  }, [
    activeCell,
    selection,
    sheet,
    rows,
    cols,
    handleUndo,
    handleRedo,
    handleToggleStyle,
    handleClearSelection,
    applySheetChange,
  ]);

  const handleSendAiPrompt = useCallback(
    async (prompt: string) => {
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        text: prompt,
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev, userMsg]);
      setAiLoading(true);

      try {
        const result = await askGeminiSpreadsheet({
          prompt,
          sheet,
          evaluated,
          selection,
          apiKey,
          model,
        });

        if (
          (result.clearRanges && result.clearRanges.length > 0) ||
          result.updates.length > 0
        ) {
          applySheetChange((prev) => {
            const next = { ...prev };

            if (result.clearRanges) {
              for (const rangeStr of result.clearRanges) {
                const coords = parseRangeString(rangeStr);
                for (const c of coords) {
                  delete next[coordToAddress(c)];
                }
              }
            }

            for (const upd of result.updates) {
              if (upd.raw === "" && !upd.style) {
                delete next[upd.address];
              } else {
                next[upd.address] = {
                  raw: upd.raw,
                  style: upd.style ?? next[upd.address]?.style,
                };
              }
            }

            return next;
          });
        }

        const aiMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: result.message,
          updates: result.updates,
          clearRanges: result.clearRanges,
          applied: result.updates.length > 0,
          timestamp: Date.now(),
        };
        setChatMessages((prev) => [...prev, aiMsg]);
      } catch (err) {
        const errMsg: ChatMessage = {
          id: `e_${Date.now()}`,
          role: "assistant",
          text:
            err instanceof Error
              ? err.message
              : "AI処理中にエラーが発生しました。",
          error: true,
          timestamp: Date.now(),
        };
        setChatMessages((prev) => [...prev, errMsg]);
      } finally {
        setAiLoading(false);
      }
    },
    [sheet, evaluated, selection, apiKey, model, applySheetChange],
  );

  const handleSaveSettings = useCallback((newKey: string, newModel: string) => {
    saveGeminiApiKey(newKey);
    saveGeminiModel(newModel);
    setApiKey(getEffectiveGeminiApiKey());
    setModel(newModel);
  }, []);

  const activeAddress = coordToAddress(activeCell);
  const activeRaw = sheet[activeAddress]?.raw ?? "";
  const activeStyle = sheet[activeAddress]?.style ?? {};
  const rangeLabel = formatRangeLabel(selection);

  const selectionStats = useMemo(() => {
    const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
    const nums: number[] = [];
    let countNonEmpty = 0;

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const addr = coordToAddress({ row: r, col: c });
        const ev = evaluated[addr];
        if (ev && ev.value !== null && ev.value !== "") {
          countNonEmpty++;
          if (typeof ev.value === "number" && Number.isFinite(ev.value)) {
            nums.push(ev.value);
          }
        }
      }
    }

    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = nums.length > 0 ? sum / nums.length : 0;
    return { countNonEmpty, numericCount: nums.length, sum, avg };
  }, [selection, evaluated]);

  return (
    <div className="app-shell">
      {shareError && (
        <div role="alert" style={{ padding: "8px 14px", background: "#fef2f2", color: "#991b1b" }}>
          {shareError}
        </div>
      )}
      <Toolbar
        canUndo={history.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        activeStyle={activeStyle}
        onToggleStyle={handleToggleStyle}
        onClearSelection={handleClearSelection}
        onMergeCells={handleMergeCells}
        onFillSelection={handleFillSelection}
        onShare={handleShare}
        shareActive={Boolean(shareId)}
        onOpenSessions={() => setSessionsOpen(true)}
        onNewSheet={handleNewSheet}
        onLoadSample={handleLoadSample}
        onImportCsv={handleImportCsv}
        onExportCsv={handleExportCsv}
        aiPanelOpen={aiPanelOpen}
        onToggleAiPanel={() => setAiPanelOpen((v) => !v)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        hasApiKey={Boolean(apiKey)}
      />

      <FormulaBar
        rangeLabel={rangeLabel}
        rawValue={activeRaw}
        onCommit={(val) => handleCommitCell(activeCell, val)}
      />

      <main className="workspace-main">
        <SpreadsheetGrid
          rows={rows}
          cols={cols}
          sheet={sheet}
          evaluated={evaluated}
          selection={selection}
          activeCell={activeCell}
          colWidths={colWidths}
          onSelectRange={handleSelectRange}
          onCommitCell={handleCommitCell}
          onClearSelection={handleClearSelection}
          onResizeColumn={handleResizeColumn}
          onAddRows={() => setRows((r) => r + 20)}
        />

        {aiPanelOpen && (
          <AiAssistantPanel
            messages={chatMessages}
            isLoading={aiLoading}
            hasApiKey={Boolean(apiKey)}
            modelName={model}
            onSendPrompt={handleSendAiPrompt}
            onOpenSettings={() => setSettingsOpen(true)}
            onClose={() => setAiPanelOpen(false)}
            onClearChat={() => setChatMessages([])}
          />
        )}
      </main>

      <footer className="status-bar">
        <div className="status-left">
          <span>
            セル: <strong>{rangeLabel}</strong>
          </span>
          <span className="status-hint">
            対応関数: SUM, AVERAGE, COUNT, MIN, MAX, IF, ROUND, CONCAT, TODAY
            など
          </span>
        </div>
        <div className="status-right">
          {selectionStats.countNonEmpty > 1 && (
            <>
              <span>
                個数: <strong>{selectionStats.countNonEmpty}</strong>
              </span>
              {selectionStats.numericCount > 0 && (
                <>
                  <span>
                    平均:{" "}
                    <strong>
                      {selectionStats.avg.toLocaleString("ja-JP", {
                        maximumFractionDigits: 2,
                      })}
                    </strong>
                  </span>
                  <span>
                    合計:{" "}
                    <strong>
                      {selectionStats.sum.toLocaleString("ja-JP", {
                        maximumFractionDigits: 2,
                      })}
                    </strong>
                  </span>
                </>
              )}
            </>
          )}
        </div>
      </footer>

      <SettingsModal
        isOpen={settingsOpen}
        currentModel={model}
        onSave={handleSaveSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      <SavedSessionsModal
        isOpen={sessionsOpen}
        sessions={savedSessions}
        error={sessionsError}
        onSave={handleSaveSession}
        onOverwrite={handleOverwriteSession}
        onLoad={handleLoadSession}
        onDelete={(id) => setSavedSessions((previous) => previous.filter((session) => session.id !== id))}
        onClose={() => setSessionsOpen(false)}
      />
    </div>
  );
};

export default App;
