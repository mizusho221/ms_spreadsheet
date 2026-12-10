import { addressToCoord, coordToAddress } from '../engine/formula';
import type { EvaluatedCell, SheetData } from '../types/spreadsheet';

export function parseCsvToSheet(csvText: string): {
  sheet: SheetData;
  rows: number;
  cols: number;
} {
  // Strip UTF-8 BOM if present
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        records.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        records.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  const sheet: SheetData = {};
  let maxCols = 0;

  records.forEach((rec, rIdx) => {
    if (rec.length > maxCols) maxCols = rec.length;
    rec.forEach((val, cIdx) => {
      if (val !== '') {
        const addr = coordToAddress({ row: rIdx, col: cIdx });
        sheet[addr] = { raw: val };
      }
    });
  });

  return {
    sheet,
    rows: Math.max(records.length, 50),
    cols: Math.max(maxCols, 26),
  };
}

function escapeCsvField(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function exportSheetToCsv(
  sheet: SheetData,
  evaluated: Record<string, EvaluatedCell>,
  useRawFormulas = false,
): string {
  let maxRow = 0;
  let maxCol = 0;
  let hasData = false;

  for (const addr of Object.keys(sheet)) {
    const cell = sheet[addr];
    if (!cell || cell.raw === '') continue;
    const coord = addressToCoord(addr);
    if (!coord) continue;
    hasData = true;
    if (coord.row > maxRow) maxRow = coord.row;
    if (coord.col > maxCol) maxCol = coord.col;
  }

  if (!hasData) return '\uFEFF';

  const lines: string[] = [];
  for (let r = 0; r <= maxRow; r++) {
    const cols: string[] = [];
    for (let c = 0; c <= maxCol; c++) {
      const addr = coordToAddress({ row: r, col: c });
      const cell = sheet[addr];
      if (!cell || cell.raw === '') {
        cols.push('');
      } else if (useRawFormulas) {
        cols.push(escapeCsvField(cell.raw));
      } else {
        const ev = evaluated[addr];
        const out = ev ? (ev.value === null ? '' : String(ev.value)) : cell.raw;
        cols.push(escapeCsvField(out));
      }
    }
    lines.push(cols.join(','));
  }

  // Add UTF-8 BOM for clean Excel compatibility on Windows
  return '\uFEFF' + lines.join('\r\n');
}
