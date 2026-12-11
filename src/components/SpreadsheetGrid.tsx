import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  colIndexToLabel,
  coordToAddress,
  normalizeRange,
} from '../engine/formula';
import type {
  CellCoord,
  EvaluatedCell,
  SelectionRange,
  SheetData,
} from '../types/spreadsheet';

interface SpreadsheetGridProps {
  rows: number;
  cols: number;
  sheet: SheetData;
  evaluated: Record<string, EvaluatedCell>;
  selection: SelectionRange;
  activeCell: CellCoord;
  colWidths: Record<number, number>;
  onSelectRange: (range: SelectionRange, active: CellCoord) => void;
  onCommitCell: (coord: CellCoord, rawValue: string) => void;
  onClearSelection: () => void;
  onResizeColumn: (colIndex: number, width: number) => void;
  onAddRows: () => void;
}

const DEFAULT_COL_WIDTH = 120;

export const SpreadsheetGrid: React.FC<SpreadsheetGridProps> = ({
  rows,
  cols,
  sheet,
  evaluated,
  selection,
  activeCell,
  colWidths,
  onSelectRange,
  onCommitCell,
  onClearSelection,
  onResizeColumn,
  onAddRows,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [editingCoord, setEditingCoord] = useState<CellCoord | null>(null);
  const [editValue, setEditValue] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const resizingRef = useRef<{
    col: number;
    startX: number;
    startWidth: number;
  } | null>(null);

  const norm = normalizeRange(selection);

  const startEditing = useCallback(
    (coord: CellCoord, initialText?: string) => {
      const addr = coordToAddress(coord);
      const currentRaw = sheet[addr]?.raw ?? '';
      setEditingCoord(coord);
      setEditValue(initialText !== undefined ? initialText : currentRaw);
    },
    [sheet],
  );

  const commitEditing = useCallback(
    (moveDir?: 'down' | 'right' | 'none') => {
      if (!editingCoord) return;
      onCommitCell(editingCoord, editValue);
      const prev = editingCoord;
      setEditingCoord(null);

      if (moveDir === 'down') {
        const nextRow = Math.min(rows - 1, prev.row + 1);
        const next = { row: nextRow, col: prev.col };
        onSelectRange({ start: next, end: next }, next);
      } else if (moveDir === 'right') {
        const nextCol = Math.min(cols - 1, prev.col + 1);
        const next = { row: prev.row, col: nextCol };
        onSelectRange({ start: next, end: next }, next);
      }

      requestAnimationFrame(() => {
        containerRef.current?.focus();
      });
    },
    [editingCoord, editValue, onCommitCell, rows, cols, onSelectRange],
  );

  const cancelEditing = useCallback(() => {
    setEditingCoord(null);
    requestAnimationFrame(() => {
      containerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (editingCoord && inputRef.current) {
      inputRef.current.focus();
      const len = inputRef.current.value.length;
      inputRef.current.setSelectionRange(len, len);
    }
  }, [editingCoord]);

  useEffect(() => {
    const handleMouseUp = () => {
      setIsDragging(false);
      resizingRef.current = null;
    };
    const handleMouseMove = (e: MouseEvent) => {
      if (resizingRef.current) {
        const { col, startX, startWidth } = resizingRef.current;
        const delta = e.clientX - startX;
        onResizeColumn(col, Math.max(56, Math.min(480, startWidth + delta)));
      }
    };
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [onResizeColumn]);

  const handleCellMouseDown = (row: number, col: number, e: React.MouseEvent) => {
    if (e.button !== 0) return;

    if (editingCoord) {
      if (editingCoord.row === row && editingCoord.col === col) {
        return;
      }
      commitEditing('none');
    }

    const clicked = { row, col };
    if (e.shiftKey) {
      onSelectRange({ start: activeCell, end: clicked }, activeCell);
    } else {
      onSelectRange({ start: clicked, end: clicked }, clicked);
      setIsDragging(true);
    }
    containerRef.current?.focus();
  };

  const handleCellMouseEnter = (row: number, col: number) => {
    if (!isDragging) return;
    onSelectRange({ start: activeCell, end: { row, col } }, activeCell);
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCoord) return;

    // Ignore shortcuts handled at window/app level (Ctrl+Z, Ctrl+C, etc.)
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const move = (dr: number, dc: number) => {
      e.preventDefault();
      if (e.shiftKey) {
        const nextEnd = {
          row: Math.max(0, Math.min(rows - 1, selection.end.row + dr)),
          col: Math.max(0, Math.min(cols - 1, selection.end.col + dc)),
        };
        onSelectRange({ start: activeCell, end: nextEnd }, activeCell);
      } else {
        const next = {
          row: Math.max(0, Math.min(rows - 1, activeCell.row + dr)),
          col: Math.max(0, Math.min(cols - 1, activeCell.col + dc)),
        };
        onSelectRange({ start: next, end: next }, next);
      }
    };

    switch (e.key) {
      case 'ArrowUp':
        move(-1, 0);
        return;
      case 'ArrowDown':
        move(1, 0);
        return;
      case 'ArrowLeft':
        move(0, -1);
        return;
      case 'ArrowRight':
        move(0, 1);
        return;
      case 'Tab':
        e.preventDefault();
        move(0, e.shiftKey ? -1 : 1);
        return;
      case 'Enter':
      case 'F2':
        e.preventDefault();
        startEditing(activeCell);
        return;
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        onClearSelection();
        return;
      default:
        // Direct typing into cell (skip IME 'Process' or special keys)
        if (
          e.key.length === 1 &&
          e.key !== 'Process' &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();
          startEditing(activeCell, e.key);
        }
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      commitEditing('down');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commitEditing('right');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditing();
    }
  };

  return (
    <div
      ref={containerRef}
      className="grid-container"
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
    >
      <table className="spreadsheet-table">
        <thead>
          <tr>
            <th
              className="corner-header"
              onClick={() =>
                onSelectRange(
                  { start: { row: 0, col: 0 }, end: { row: rows - 1, col: cols - 1 } },
                  { row: 0, col: 0 },
                )
              }
              title="全選択"
            />
            {Array.from({ length: cols }, (_, c) => {
              const width = colWidths[c] ?? DEFAULT_COL_WIDTH;
              const isColSelected = c >= norm.minCol && c <= norm.maxCol;
              return (
                <th
                  key={c}
                  className={`col-header ${isColSelected ? 'selected' : ''}`}
                  style={{ width, minWidth: width, maxWidth: width }}
                  onClick={() =>
                    onSelectRange(
                      { start: { row: 0, col: c }, end: { row: rows - 1, col: c } },
                      { row: 0, col: c },
                    )
                  }
                >
                  <span>{colIndexToLabel(c)}</span>
                  <div
                    className="col-resizer"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      resizingRef.current = {
                        col: c,
                        startX: e.clientX,
                        startWidth: width,
                      };
                    }}
                  />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => {
            const isRowSelected = r >= norm.minRow && r <= norm.maxRow;
            return (
              <tr key={r}>
                <th
                  className={`row-header ${isRowSelected ? 'selected' : ''}`}
                  onClick={() =>
                    onSelectRange(
                      { start: { row: r, col: 0 }, end: { row: r, col: cols - 1 } },
                      { row: r, col: 0 },
                    )
                  }
                >
                  {r + 1}
                </th>
                {Array.from({ length: cols }, (_, c) => {
                  const addr = coordToAddress({ row: r, col: c });
                  const covered = Object.entries(sheet).some(([anchor, mergedCell]) => {
                    const match = /^([A-Z]+)(\d+)$/.exec(anchor);
                    if (!match || !mergedCell.style?.colSpan && !mergedCell.style?.rowSpan) return false;
                    const anchorCol = match[1].split('').reduce((v, ch) => v * 26 + ch.charCodeAt(0) - 64, 0) - 1;
                    const anchorRow = Number(match[2]) - 1;
                    const colSpan = mergedCell.style.colSpan ?? 1;
                    const rowSpan = mergedCell.style.rowSpan ?? 1;
                    return (r !== anchorRow || c !== anchorCol) && r >= anchorRow && r < anchorRow + rowSpan && c >= anchorCol && c < anchorCol + colSpan;
                  });
                  if (covered) return null;
                  const cell = sheet[addr];
                  const ev = evaluated[addr];
                  const isActive = activeCell.row === r && activeCell.col === c;
                  const isSelected =
                    r >= norm.minRow &&
                    r <= norm.maxRow &&
                    c >= norm.minCol &&
                    c <= norm.maxCol;
                  const isEditing =
                    editingCoord?.row === r && editingCoord?.col === c;

                  const style = cell?.style;
                  const width = colWidths[c] ?? DEFAULT_COL_WIDTH;

                  const autoAlign =
                    style?.align ??
                    (typeof ev?.value === 'number' ? 'right' : 'left');

                  return (
                    <td
                      key={c}
                      className={[
                        'grid-cell',
                        isSelected ? 'in-selection' : '',
                        isActive ? 'active-cell' : '',
                        ev?.error ? 'cell-error' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      style={{
                        width,
                        minWidth: width,
                        maxWidth: width,
                        backgroundColor: style?.bgColor || undefined,
                        color: ev?.error ? '#dc2626' : style?.textColor || undefined,
                        fontWeight: style?.bold ? 700 : 400,
                        fontStyle: style?.italic ? 'italic' : 'normal',
                        textAlign: autoAlign,
                      }}
                      colSpan={style?.colSpan ?? 1}
                      rowSpan={style?.rowSpan ?? 1}
                      onMouseDown={(e) => handleCellMouseDown(r, c, e)}
                      onMouseEnter={() => handleCellMouseEnter(r, c)}
                      onDoubleClick={() => startEditing({ row: r, col: c })}
                    >
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          type="text"
                          className="cell-editor"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={handleInputKeyDown}
                          onBlur={() => commitEditing('none')}
                        />
                      ) : (
                        <span className="cell-text">{ev?.display ?? ''}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="grid-footer-actions">
        <button type="button" className="btn btn-secondary" onClick={onAddRows}>
          + 20行追加
        </button>
      </div>
    </div>
  );
};
