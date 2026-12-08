// Local pad server for `bun run dev`: `next dev` proxies /ws/* here (see
// next.config.ts). On Vercel the same rooms run in app/ws/[code]/route.ts.
// Run with `node src/server/main.ts` (Node type stripping).
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { ROOM_CODE_PATTERN } from "../lib/pad-doc.ts";
import { getOrCreateRoom, type Room, RoomLimitError } from "./rooms.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var ${name}`);
  return value;
}

const port = Number.parseInt(requireEnv("PORT"), 10);
/** Origin of the Next.js app; the only origin allowed to open a pad socket. */
const clientOrigin = new URL(requireEnv("CLIENT_ORIGIN")).origin;

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 8 * 1024 * 1024,
});

const server = createServer((_req, res) => {
  res.writeHead(404);
  res.end();
});

server.on("upgrade", (req, socket, head) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  const code = /^\/ws\/([^/]+)$/.exec(pathname)?.[1];
  if (
    !code ||
    !ROOM_CODE_PATTERN.test(code) ||
    req.headers.origin !== clientOrigin
  ) {
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    return;
  }
  let room: Room;
  try {
    room = getOrCreateRoom(code);
  } catch (error) {
    if (!(error instanceof RoomLimitError)) console.error(error);
    socket.end("HTTP/1.1 503 Service Unavailable\r\n\r\n");
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => room.connect(ws));
});

server.listen(port, () => {
  console.log(
    `> pad server on ws://localhost:${port}, accepting ${clientOrigin}`,
  );
});
