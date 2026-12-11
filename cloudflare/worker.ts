interface Env {
  SHEETS: DurableObjectNamespace<SharedSheet>;
  ASSETS: Fetcher;
}

export class SharedSheet {
  private state: DurableObjectState;
  private sockets = new Set<WebSocket>();

  constructor(state: DurableObjectState) {
    this.state = state;
    this.state.getWebSockets().forEach((socket) => this.sockets.add(socket));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/ws")) {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket required", { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.state.acceptWebSocket(server);
      this.sockets.add(server);
      const saved = await this.state.storage.get<string>("sheet");
      if (saved) server.send(JSON.stringify({ type: "sheet", sheet: JSON.parse(saved) }));
      return new Response(null, { status: 101, webSocket: client });
    }
    if (request.method === "GET") {
      const sheet = await this.state.storage.get<string>("sheet");
      if (!sheet) return Response.json({ error: "Shared sheet not found" }, { status: 404 });
      return Response.json({ sheet: JSON.parse(sheet) });
    }
    if (request.method === "PUT" || request.method === "POST") {
      let body: { sheet?: unknown };
      try { body = await request.json() as { sheet?: unknown }; } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
      if (!body.sheet || typeof body.sheet !== "object" || JSON.stringify(body.sheet).length > 1_000_000) {
        return Response.json({ error: "Invalid or oversized sheet" }, { status: 400 });
      }
      const serialized = JSON.stringify(body.sheet);
      await this.state.storage.put("sheet", serialized);
      const message = JSON.stringify({ type: "sheet", sheet: body.sheet });
      for (const socket of this.sockets) {
        try { socket.send(message); } catch { this.sockets.delete(socket); }
      }
      return Response.json({ ok: true });
    }
    return new Response("Method not allowed", { status: 405 });
  }

  webSocketClose(socket: WebSocket) { this.sockets.delete(socket); }
  webSocketError(socket: WebSocket) { this.sockets.delete(socket); }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/sheets")) {
      if (request.method === "POST" && url.pathname === "/api/sheets") {
        let body: { sheet?: unknown };
        try { body = await request.json() as { sheet?: unknown }; } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
        if (!body.sheet || typeof body.sheet !== "object") return Response.json({ error: "Sheet required" }, { status: 400 });
        const id = crypto.randomUUID();
        const stub = env.SHEETS.get(env.SHEETS.idFromName(id));
        const saved = await stub.fetch("https://sheet.internal/", { method: "PUT", body: JSON.stringify({ sheet: body.sheet }) });
        if (!saved.ok) return saved;
        return Response.json({ id });
      }
      const match = /^\/api\/sheets\/([a-f0-9-]{36})(\/ws)?$/i.exec(url.pathname);
      if (!match) return Response.json({ error: "Invalid share link" }, { status: 404 });
      const stub = env.SHEETS.get(env.SHEETS.idFromName(match[1]));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
