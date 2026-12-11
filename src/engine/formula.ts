import type {
  CellCoord,
  CellScalar,
  CellStyle,
  EvaluatedCell,
  SelectionRange,
  SheetData,
} from '../types/spreadsheet';

export function colIndexToLabel(col: number): string {
  let index = col;
  let label = '';
  while (index >= 0) {
    label = String.fromCharCode((index % 26) + 65) + label;
    index = Math.floor(index / 26) - 1;
  }
  return label;
}

export function colLabelToIndex(label: string): number {
  const upper = label.toUpperCase();
  let result = 0;
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    result = result * 26 + (code - 64);
  }
  return result - 1;
}

export function coordToAddress(coord: CellCoord): string {
  return `${colIndexToLabel(coord.col)}${coord.row + 1}`;
}

export function addressToCoord(address: string): CellCoord | null {
  const match = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(address.trim());
  if (!match) return null;
  const col = colLabelToIndex(match[1]);
  const row = parseInt(match[2], 10) - 1;
  if (col < 0 || row < 0) return null;
  return { row, col };
}

export function normalizeRange(range: SelectionRange): {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
} {
  return {
    minRow: Math.min(range.start.row, range.end.row),
    maxRow: Math.max(range.start.row, range.end.row),
    minCol: Math.min(range.start.col, range.end.col),
    maxCol: Math.max(range.start.col, range.end.col),
  };
}

export function formatRangeLabel(range: SelectionRange): string {
  const { minRow, maxRow, minCol, maxCol } = normalizeRange(range);
  const startAddr = coordToAddress({ row: minRow, col: minCol });
  if (minRow === maxRow && minCol === maxCol) {
    return startAddr;
  }
  const endAddr = coordToAddress({ row: maxRow, col: maxCol });
  return `${startAddr}:${endAddr}`;
}

export function parseRangeString(rangeStr: string): CellCoord[] {
  const parts = rangeStr.split(':');
  if (parts.length !== 2) return [];
  const start = addressToCoord(parts[0]);
  const end = addressToCoord(parts[1]);
  if (!start || !end) return [];
  const { minRow, maxRow, minCol, maxCol } = normalizeRange({ start, end });
  const coords: CellCoord[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      coords.push({ row: r, col: c });
    }
  }
  return coords;
}

type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'BOOL'
  | 'IDENT'
  | 'CELL'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'COLON';

interface Token {
  type: TokenType;
  value: string;
}

class FormulaError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = expr.length;

  while (i < len) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '"') {
      i++;
      let str = '';
      while (i < len && expr[i] !== '"') {
        if (expr[i] === '\\' && i + 1 < len) {
          str += expr[i + 1];
          i += 2;
        } else {
          str += expr[i];
          i++;
        }
      }
      if (i >= len) throw new FormulaError('#ERROR!');
      i++; // closing quote
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'COLON', value: ':' });
      i++;
      continue;
    }

    // Multi-char operators
    const two = expr.slice(i, i + 2);
    if (two === '<>' || two === '!=' || two === '<=' || two === '>=') {
      tokens.push({ type: 'OP', value: two });
      i += 2;
      continue;
    }
    if ('+-*/^=<>'.includes(ch)) {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(expr[i + 1]))) {
      let numStr = '';
      let hasDot = false;
      while (i < len && (/[0-9]/.test(expr[i]) || (expr[i] === '.' && !hasDot))) {
        if (expr[i] === '.') hasDot = true;
        numStr += expr[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: numStr });
      continue;
    }

    // Identifiers, booleans, or cell references (including $A$1)
    if (/[A-Za-z_$]/.test(ch)) {
      let ident = '';
      while (i < len && /[A-Za-z0-9_$]/.test(expr[i])) {
        ident += expr[i];
        i++;
      }
      const upper = ident.toUpperCase();
      if (upper === 'TRUE' || upper === 'FALSE') {
        tokens.push({ type: 'BOOL', value: upper });
      } else if (/^\$?[A-Za-z]+\$?\d+$/.test(ident)) {
        tokens.push({ type: 'CELL', value: ident.replace(/\$/g, '').toUpperCase() });
      } else {
        tokens.push({ type: 'IDENT', value: upper });
      }
      continue;
    }

    throw new FormulaError('#ERROR!');
  }

  return tokens;
}

interface RangeValue {
  values: CellScalar[];
  rows: number;
  cols: number;
}
type EvalArg = CellScalar | CellScalar[] | RangeValue;

function toNumber(val: CellScalar): number {
  if (val === null || val === '') return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const cleaned = String(val).replace(/,/g, '').trim();
  if (cleaned === '') return 0;
  const n = Number(cleaned);
  if (Number.isNaN(n)) throw new FormulaError('#VALUE!');
  return n;
}

function toBoolean(val: CellScalar): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (val === null || val === '') return false;
  return String(val).toUpperCase() === 'TRUE';
}

function flattenArgs(args: EvalArg[]): CellScalar[] {
  const result: CellScalar[] = [];
  for (const arg of args) {
    if (Array.isArray(arg)) {
      result.push(...arg);
    } else if (typeof arg === 'object' && arg !== null && 'values' in arg) {
      result.push(...arg.values);
    } else {
      result.push(arg);
    }
  }
  return result;
}

function scalarArg(arg: EvalArg | undefined, fallback: CellScalar = null): CellScalar {
  if (arg === undefined) return fallback;
  if (Array.isArray(arg)) return arg[0] ?? fallback;
  if (typeof arg === 'object' && arg !== null && 'values' in arg) return arg.values[0] ?? fallback;
  return arg;
}

function extractNumbers(args: EvalArg[]): number[] {
  const flat = flattenArgs(args);
  const nums: number[] = [];
  for (const item of flat) {
    if (typeof item === 'number' && !Number.isNaN(item)) {
      nums.push(item);
    } else if (typeof item === 'string' && item.trim() !== '') {
      const parsed = Number(item.replace(/,/g, '').trim());
      if (!Number.isNaN(parsed)) {
        nums.push(parsed);
      }
    }
  }
  return nums;
}

function callFunction(name: string, args: EvalArg[]): CellScalar {
  switch (name) {
    case 'VLOOKUP':
    case 'HLOOKUP': {
      if (args.length < 3 || typeof args[1] !== 'object' || args[1] === null || !('values' in args[1])) throw new FormulaError('#VALUE!');
      const lookup = scalarArg(args[0]);
      const table = args[1] as RangeValue;
      const indexArg = args[2];
      const index = Math.trunc(toNumber(scalarArg(indexArg, 0)));
      const exactArg = args[3];
      const exact = exactArg === undefined || toBoolean(scalarArg(exactArg));
      if (index < 1 || index > (name === 'VLOOKUP' ? table.cols : table.rows)) throw new FormulaError('#REF!');
      const outer = name === 'VLOOKUP' ? table.rows : table.cols;
      let approximate: CellScalar = null;
      let hasApproximate = false;
      for (let i = 0; i < outer; i++) {
        const probe = name === 'VLOOKUP' ? table.values[i * table.cols] : table.values[i];
        if (probe === lookup || String(probe ?? '').toLowerCase() === String(lookup ?? '').toLowerCase()) {
          const result = name === 'VLOOKUP' ? table.values[i * table.cols + index - 1] : table.values[(index - 1) * table.cols + i];
          return result ?? null;
        }
        if (!exact && probe !== null && probe !== '') {
          const probeNumber = Number(probe);
          const lookupNumber = Number(lookup);
          const eligible = Number.isFinite(probeNumber) && Number.isFinite(lookupNumber)
            ? probeNumber <= lookupNumber
            : String(probe).localeCompare(String(lookup), undefined, { sensitivity: 'base' }) <= 0;
          if (eligible) {
            approximate = name === 'VLOOKUP' ? table.values[i * table.cols + index - 1] : table.values[(index - 1) * table.cols + i];
            hasApproximate = true;
          }
        }
      }
      if (!exact && hasApproximate) return approximate;
      throw new FormulaError('#N/A');
    }
    case 'SUM': {
      const nums = extractNumbers(args);
      return nums.reduce((acc, n) => acc + n, 0);
    }
    case 'AVERAGE':
    case 'AVG': {
      const nums = extractNumbers(args);
      if (nums.length === 0) throw new FormulaError('#DIV/0!');
      return nums.reduce((acc, n) => acc + n, 0) / nums.length;
    }
    case 'COUNT': {
      return extractNumbers(args).length;
    }
    case 'COUNTA': {
      return flattenArgs(args).filter((v) => v !== null && v !== '').length;
    }
    case 'MIN': {
      const nums = extractNumbers(args);
      if (nums.length === 0) return 0;
      return Math.min(...nums);
    }
    case 'MAX': {
      const nums = extractNumbers(args);
      if (nums.length === 0) return 0;
      return Math.max(...nums);
    }
    case 'IF': {
      if (args.length < 2) throw new FormulaError('#VALUE!');
      const condVal = scalarArg(args[0]);
      const cond = toBoolean(condVal);
      if (cond) {
        const t = args[1];
        return scalarArg(t);
      }
      if (args.length >= 3) {
        const f = args[2];
        return scalarArg(f);
      }
      return false;
    }
    case 'ROUND': {
      if (args.length < 1) throw new FormulaError('#VALUE!');
      const num = toNumber(scalarArg(args[0], 0));
      const digits = args.length >= 2 ? toNumber(scalarArg(args[1], 0)) : 0;
      const factor = Math.pow(10, Math.trunc(digits));
      return Math.round(num * factor) / factor;
    }
    case 'ABS': {
      if (args.length < 1) throw new FormulaError('#VALUE!');
      const num = toNumber(scalarArg(args[0], 0));
      return Math.abs(num);
    }
    case 'SQRT': {
      if (args.length < 1) throw new FormulaError('#VALUE!');
      const num = toNumber(scalarArg(args[0], 0));
      if (num < 0) throw new FormulaError('#NUM!');
      return Math.sqrt(num);
    }
    case 'CONCAT':
    case 'CONCATENATE': {
      return flattenArgs(args)
        .map((v) => (v === null ? '' : String(v)))
        .join('');
    }
    case 'LEN': {
      if (args.length < 1) throw new FormulaError('#VALUE!');
      const val = scalarArg(args[0], '');
      return String(val ?? '').length;
    }
    case 'UPPER': {
      if (args.length < 1) throw new FormulaError('#VALUE!');
      const val = scalarArg(args[0], '');
      return String(val ?? '').toUpperCase();
    }
    case 'LOWER': {
      if (args.length < 1) throw new FormulaError('#VALUE!');
      const val = scalarArg(args[0], '');
      return String(val ?? '').toLowerCase();
    }
    case 'TODAY': {
      const now = new Date();
      return `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    }
    case 'NOW': {
      const now = new Date();
      return `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    default:
      throw new FormulaError('#NAME?');
  }
}

export function formatCellValue(value: CellScalar, style?: CellStyle): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '#NUM!';
    const fmt = style?.numberFormat ?? 'auto';
    if (fmt === 'currency') {
      return new Intl.NumberFormat('ja-JP', {
        style: 'currency',
        currency: 'JPY',
        maximumFractionDigits: 0,
      }).format(value);
    }
    if (fmt === 'percent') {
      return `${(value * 100).toFixed(1)}%`;
    }
    if (fmt === 'number') {
      return new Intl.NumberFormat('ja-JP', {
        maximumFractionDigits: 2,
      }).format(value);
    }
    // auto
    if (Number.isInteger(value)) {
      return value.toLocaleString('ja-JP');
    }
    const rounded = Math.round(value * 10000) / 10000;
    return rounded.toLocaleString('ja-JP', { maximumFractionDigits: 4 });
  }
  return String(value);
}

function parseRawLiteral(raw: string): CellScalar {
  if (raw === '') return null;
  const upper = raw.trim().toUpperCase();
  if (upper === 'TRUE') return true;
  if (upper === 'FALSE') return false;
  // Check numeric string (allow optional leading minus, commas, or decimal)
  const trimmed = raw.trim();
  if (/^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(trimmed) || /^-?\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed.replace(/,/g, ''));
    if (!Number.isNaN(n) && Number.isFinite(n)) {
      return n;
    }
  }
  return raw;
}

export function evaluateSheet(sheet: SheetData): Record<string, EvaluatedCell> {
  const cache: Record<string, EvaluatedCell> = {};
  const visiting = new Set<string>();

  const evalAddress = (address: string): EvaluatedCell => {
    const normalized = address.toUpperCase();
    if (cache[normalized]) return cache[normalized];

    const cell = sheet[normalized];
    if (!cell || cell.raw === '') {
      const empty: EvaluatedCell = { value: null, display: '', isFormula: false };
      cache[normalized] = empty;
      return empty;
    }

    const raw = cell.raw;
    if (!raw.startsWith('=')) {
      const val = parseRawLiteral(raw);
      const evaluated: EvaluatedCell = {
        value: val,
        display: formatCellValue(val, cell.style),
        isFormula: false,
      };
      cache[normalized] = evaluated;
      return evaluated;
    }

    if (visiting.has(normalized)) {
      const errCell: EvaluatedCell = {
        value: '#CYCLE!',
        display: '#CYCLE!',
        error: '#CYCLE!',
        isFormula: true,
      };
      return errCell;
    }

    visiting.add(normalized);
    try {
      const expr = raw.slice(1).trim();
      if (!expr) {
        throw new FormulaError('#ERROR!');
      }
      const tokens = tokenize(expr);
      let pos = 0;

      const peek = (): Token | undefined => tokens[pos];
      const consume = (): Token => tokens[pos++];

      const evalCellScalar = (addr: string): CellScalar => {
        const res = evalAddress(addr);
        if (res.error) throw new FormulaError(res.error);
        return res.value;
      };

      const parseComparison = (): CellScalar => {
        let left = parseAddSub();
        while (peek()?.type === 'OP' && ['=', '<>', '!=', '<', '<=', '>', '>='].includes(peek()!.value)) {
          const op = consume().value;
          const right = parseAddSub();
          switch (op) {
            case '=':
              left = left === right;
              break;
            case '<>':
            case '!=':
              left = left !== right;
              break;
            case '<':
              left = toNumber(left) < toNumber(right);
              break;
            case '<=':
              left = toNumber(left) <= toNumber(right);
              break;
            case '>':
              left = toNumber(left) > toNumber(right);
              break;
            case '>=':
              left = toNumber(left) >= toNumber(right);
              break;
          }
        }
        return left;
      };

      const parseAddSub = (): CellScalar => {
        let left = parseMulDiv();
        while (peek()?.type === 'OP' && (peek()!.value === '+' || peek()!.value === '-')) {
          const op = consume().value;
          const right = parseMulDiv();
          if (op === '+') {
            left = toNumber(left) + toNumber(right);
          } else {
            left = toNumber(left) - toNumber(right);
          }
        }
        return left;
      };

      const parseMulDiv = (): CellScalar => {
        let left = parsePower();
        while (peek()?.type === 'OP' && (peek()!.value === '*' || peek()!.value === '/')) {
          const op = consume().value;
          const right = parsePower();
          if (op === '*') {
            left = toNumber(left) * toNumber(right);
          } else {
            const denom = toNumber(right);
            if (denom === 0) throw new FormulaError('#DIV/0!');
            left = toNumber(left) / denom;
          }
        }
        return left;
      };

      const parsePower = (): CellScalar => {
        const left = parseUnary();
        if (peek()?.type === 'OP' && peek()!.value === '^') {
          consume();
          const right = parsePower();
          return Math.pow(toNumber(left), toNumber(right));
        }
        return left;
      };

      const parseUnary = (): CellScalar => {
        if (peek()?.type === 'OP' && (peek()!.value === '-' || peek()!.value === '+')) {
          const op = consume().value;
          const val = parseUnary();
          return op === '-' ? -toNumber(val) : toNumber(val);
        }
        return parsePrimary();
      };

      const parseArg = (): EvalArg => {
        const cur = peek();
        const next = tokens[pos + 1];
        if (cur?.type === 'CELL' && next?.type === 'COLON') {
          const startAddr = consume().value;
          consume(); // ':'
          const endTok = peek();
          if (endTok?.type !== 'CELL') throw new FormulaError('#REF!');
          const endAddr = consume().value;
          const coords = parseRangeString(`${startAddr}:${endAddr}`);
          if (coords.length === 0) throw new FormulaError('#REF!');
          const { minRow, maxRow, minCol, maxCol } = normalizeRange({ start: addressToCoord(startAddr)!, end: addressToCoord(endAddr)! });
          return { values: coords.map((c) => evalCellScalar(coordToAddress(c))), rows: maxRow - minRow + 1, cols: maxCol - minCol + 1 };
        }
        return parseComparison();
      };

      const parsePrimary = (): CellScalar => {
        const tok = peek();
        if (!tok) throw new FormulaError('#ERROR!');

        if (tok.type === 'NUMBER') {
          consume();
          return Number(tok.value);
        }
        if (tok.type === 'STRING') {
          consume();
          return tok.value;
        }
        if (tok.type === 'BOOL') {
          consume();
          return tok.value === 'TRUE';
        }
        if (tok.type === 'CELL') {
          consume();
          return evalCellScalar(tok.value);
        }
        if (tok.type === 'IDENT') {
          const fnName = consume().value;
          if (peek()?.type !== 'LPAREN') {
            throw new FormulaError('#NAME?');
          }
          consume(); // '('
          const args: EvalArg[] = [];
          if (peek()?.type !== 'RPAREN') {
            args.push(parseArg());
            while (peek()?.type === 'COMMA') {
              consume();
              args.push(parseArg());
            }
          }
          if (peek()?.type !== 'RPAREN') {
            throw new FormulaError('#ERROR!');
          }
          consume(); // ')'
          return callFunction(fnName, args);
        }
        if (tok.type === 'LPAREN') {
          consume();
          const val = parseComparison();
          if (peek()?.type !== 'RPAREN') throw new FormulaError('#ERROR!');
          consume();
          return val;
        }

        throw new FormulaError('#ERROR!');
      };

      const result = parseComparison();
      if (pos < tokens.length) {
        throw new FormulaError('#ERROR!');
      }

      const evaluated: EvaluatedCell = {
        value: result,
        display: formatCellValue(result, cell.style),
        isFormula: true,
      };
      cache[normalized] = evaluated;
      return evaluated;
    } catch (err) {
      const code = err instanceof FormulaError ? err.code : '#ERROR!';
      const errCell: EvaluatedCell = {
        value: code,
        display: code,
        error: code,
        isFormula: true,
      };
      cache[normalized] = errCell;
      return errCell;
    } finally {
      visiting.delete(normalized);
    }
  };

  for (const addr of Object.keys(sheet)) {
    evalAddress(addr);
  }

  return cache;
}
