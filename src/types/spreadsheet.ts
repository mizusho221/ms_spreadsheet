export type CellAlign = 'left' | 'center' | 'right';
export type NumberFormat = 'auto' | 'currency' | 'percent' | 'number';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: CellAlign;
  bgColor?: string;
  textColor?: string;
  numberFormat?: NumberFormat;
  /** Span metadata used by merged cells; stored on the top-left cell. */
  rowSpan?: number;
  colSpan?: number;
}

export interface CellData {
  raw: string;
  style?: CellStyle;
}

export type SheetData = Record<string, CellData>;

export interface SavedSession {
  id: string;
  name: string;
  sheet: SheetData;
  rows: number;
  cols: number;
  colWidths: Record<number, number>;
  updatedAt: number;
}

export interface CellCoord {
  row: number; // 0-indexed
  col: number; // 0-indexed
}

export interface SelectionRange {
  start: CellCoord;
  end: CellCoord;
}

export type CellScalar = string | number | boolean | null;

export interface EvaluatedCell {
  value: CellScalar;
  display: string;
  error?: string;
  isFormula: boolean;
}

export interface AiCellUpdate {
  address: string;
  raw: string;
  style?: CellStyle;
}

export interface AiActionResult {
  message: string;
  updates: AiCellUpdate[];
  clearRanges?: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  updates?: AiCellUpdate[];
  clearRanges?: string[];
  applied?: boolean;
  error?: boolean;
  timestamp: number;
}
