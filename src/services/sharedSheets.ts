import type { SheetData } from "../types/spreadsheet";

export async function createSharedSheet(sheet: SheetData): Promise<string> {
  const response = await fetch("/api/sheets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sheet }),
  });
  if (!response.ok) throw new Error("共有シートを作成できませんでした。");
  return (await response.json() as { id: string }).id;
}

export async function loadSharedSheet(id: string): Promise<SheetData> {
  const response = await fetch(`/api/sheets/${encodeURIComponent(id)}`);
  if (!response.ok) throw new Error("共有シートを読み込めませんでした。");
  return (await response.json() as { sheet: SheetData }).sheet;
}

export async function saveSharedSheet(id: string, sheet: SheetData): Promise<void> {
  const response = await fetch(`/api/sheets/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sheet }),
  });
  if (!response.ok) throw new Error("共有シートの保存に失敗しました。");
}

export function subscribeSharedSheet(id: string, onSheet: (sheet: SheetData) => void): WebSocket {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}/api/sheets/${encodeURIComponent(id)}/ws`);
  socket.addEventListener("message", (event) => {
    try {
      const message = JSON.parse(String(event.data)) as { type?: string; sheet?: SheetData };
      if (message.type === "sheet" && message.sheet) onSheet(message.sheet);
    } catch { /* Ignore malformed messages. */ }
  });
  return socket;
}
