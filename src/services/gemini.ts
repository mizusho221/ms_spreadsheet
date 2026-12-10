import { addressToCoord, formatRangeLabel } from '../engine/formula';
import type {
  AiActionResult,
  AiCellUpdate,
  EvaluatedCell,
  SelectionRange,
  SheetData,
} from '../types/spreadsheet';

export const GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash（高速・推奨）' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro（高精度）' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
] as const;

const STORAGE_KEY_API = 'ms_spreadsheet_gemini_api_key';
const STORAGE_KEY_MODEL = 'ms_spreadsheet_gemini_model';

export function getEnvGeminiApiKey(): string {
  return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
}

export function getStoredGeminiApiKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_API)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function getEffectiveGeminiApiKey(): string {
  return getStoredGeminiApiKey() || getEnvGeminiApiKey();
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEY_API, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY_API);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredGeminiModel(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_MODEL) || 'gemini-2.5-flash';
  } catch {
    return 'gemini-2.5-flash';
  }
}

export function saveGeminiModel(model: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_MODEL, model);
  } catch {
    // ignore
  }
}

function buildSheetContext(
  sheet: SheetData,
  evaluated: Record<string, EvaluatedCell>,
  selection: SelectionRange,
): string {
  const entries: string[] = [];
  const sortedKeys = Object.keys(sheet)
    .filter((k) => sheet[k] && sheet[k].raw !== '')
    .sort((a, b) => {
      const ca = addressToCoord(a);
      const cb = addressToCoord(b);
      if (!ca || !cb) return a.localeCompare(b);
      return ca.row !== cb.row ? ca.row - cb.row : ca.col - cb.col;
    })
    .slice(0, 250);

  for (const addr of sortedKeys) {
    const cell = sheet[addr];
    const ev = evaluated[addr];
    if (cell.raw.startsWith('=')) {
      entries.push(`${addr}: raw="${cell.raw}", value=${JSON.stringify(ev?.value ?? '')}`);
    } else {
      entries.push(`${addr}: ${JSON.stringify(cell.raw)}`);
    }
  }

  const selLabel = formatRangeLabel(selection);
  return [
    `現在の選択範囲: ${selLabel}`,
    `セル数（非空）: ${Object.keys(sheet).filter((k) => sheet[k]?.raw !== '').length}`,
    entries.length > 0 ? `シート内容:\n${entries.join('\n')}` : 'シート内容: (空のシート)',
  ].join('\n');
}

const SYSTEM_INSTRUCTION = `あなたは「MS Spreadsheet」に統合されたGoogle AI表計算アシスタントです。
ユーザーの日本語の指示に従い、スプレッドシートの分析、数式の作成、表データの生成、データ整形を行います。

このスプレッドシートでサポートされている関数一覧:
SUM, AVERAGE (AVG), COUNT, COUNTA, MIN, MAX, IF, ROUND, ABS, SQRT, CONCAT (CONCATENATE), LEN, UPPER, LOWER, TODAY, NOW
数式は必ず "=" で始め、文字列リテラルはダブルクォーテーション (") で囲んでください。
例: =SUM(B2:B10), =IF(E2>=50000,"達成","未達成"), =C2*D2

必ず以下のJSON形式のみで返答してください（Markdownコードブロックは使わず純粋なJSONのみ）:
{
  "message": "ユーザーへの簡潔で分かりやすい日本語の返答",
  "clearRanges": ["A1:F20"],
  "updates": [
    {
      "address": "A1",
      "raw": "セルの値または数式",
      "style": {
        "bold": true,
        "align": "center",
        "bgColor": "#e8f0fe",
        "textColor": "#1a365d",
        "numberFormat": "currency"
      }
    }
  ]
}

ルール:
- 質問・分析だけでシートを変更しない場合は、"updates": [] にしてください。
- "clearRanges" は既存データを置き換えて新しい表を作る場合など、必要なときだけ指定してください。不要なら省略または空配列にしてください。
- "style" は省略可能です。align は "left" | "center" | "right"、numberFormat は "auto" | "currency" | "percent" | "number" のみ使用してください。
- 金額には numberFormat: "currency"、割合には "percent" を使うと見やすくなります。
- セル番地は必ず "A1" のような大文字英字+数字で指定してください。`;

export async function askGeminiSpreadsheet(params: {
  prompt: string;
  sheet: SheetData;
  evaluated: Record<string, EvaluatedCell>;
  selection: SelectionRange;
  apiKey: string;
  model: string;
}): Promise<AiActionResult> {
  const { prompt, sheet, evaluated, selection, apiKey, model } = params;
  if (!apiKey) {
    throw new Error('Google AI (Gemini) APIキーが設定されていません。右上の「AI設定」からAPIキーを入力してください。');
  }

  const context = buildSheetContext(sheet, evaluated, selection);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${context}\n\nユーザーの指示:\n${prompt}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    let errDetail = `HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        errDetail = errJson.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(`Gemini APIエラー: ${errDetail}`);
  }

  const data = await response.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  if (!rawText) {
    throw new Error('Gemini APIから空のレスポンスが返されました。');
  }

  // Strip accidental markdown fences if any
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: Partial<AiActionResult>;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return {
      message: rawText,
      updates: [],
    };
  }

  const validUpdates: AiCellUpdate[] = Array.isArray(parsed.updates)
    ? parsed.updates
        .filter(
          (u): u is AiCellUpdate =>
            Boolean(u) &&
            typeof u.address === 'string' &&
            addressToCoord(u.address) !== null &&
            typeof u.raw === 'string',
        )
        .map((u) => ({
          address: u.address.toUpperCase().replace(/\$/g, ''),
          raw: u.raw,
          style: u.style,
        }))
    : [];

  return {
    message: typeof parsed.message === 'string' ? parsed.message : '処理が完了しました。',
    updates: validUpdates,
    clearRanges: Array.isArray(parsed.clearRanges) ? parsed.clearRanges : undefined,
  };
}
