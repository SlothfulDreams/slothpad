// Standalone pad server: in-memory Yjs rooms over WebSockets + sandboxed runs.
// Run with `node src/server/main.ts` (Node type stripping).
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { ROOM_CODE_PATTERN } from "../lib/pad-doc.ts";
import { handleApi } from "./api.ts";
import { getRoom } from "./rooms.ts";
import { availableLanguages } from "./runner.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var ${name}`);
  return value;
}

const port = Number.parseInt(requireEnv("PORT"), 10);
/** Origin of the Next.js frontend; the only origin allowed to call this server. */
const clientOrigin = new URL(requireEnv("CLIENT_ORIGIN")).origin;

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 8 * 1024 * 1024,
});

const server = createServer((req, res) => {
  void handleApi(req, res, clientOrigin);
});

server.on("upgrade", (req, socket, head) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  const match = /^\/ws\/([^/]+)$/.exec(pathname);
  if (!match || req.headers.origin !== clientOrigin) {
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    const code = match[1];
    const room = ROOM_CODE_PATTERN.test(code) ? getRoom(code) : undefined;
    // 44xx close codes tell y-websocket not to reconnect.
    if (!room) ws.close(4404, "Pad not found");
    else room.connect(ws);
  });
});

server.listen(port, () => {
  console.log(`> pad server on http://localhost:${port}`);
  console.log(`> accepting ${clientOrigin}`);
  console.log(`> languages: ${availableLanguages().join(", ")}`);
});
