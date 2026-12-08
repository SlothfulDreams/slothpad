import type { IncomingMessage, ServerResponse } from "node:http";
import { createRoom, RoomLimitError } from "./rooms.ts";

function send(res: ServerResponse, status: number, body?: unknown) {
  if (body === undefined) {
    res.writeHead(status);
    res.end();
    return;
  }
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

/** POST /rooms → 201 { code }. Everything else happens over the pad's WebSocket. */
export function handleApi(
  req: IncomingMessage,
  res: ServerResponse,
  clientOrigin: string,
) {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  res.setHeader("access-control-allow-origin", clientOrigin);
  res.setHeader("vary", "origin");

  if (req.method === "OPTIONS") {
    res.setHeader("access-control-allow-methods", "POST");
    send(res, 204);
    return;
  }

  if (pathname !== "/rooms" || req.method !== "POST") {
    send(res, 404, { error: "Not found" });
    return;
  }

  try {
    send(res, 201, { code: createRoom().code });
  } catch (error) {
    // Never let one bad request take down the process (and every pad in it).
    if (error instanceof RoomLimitError) {
      send(res, 503, { error: error.message });
    } else {
      console.error(error);
      send(res, 500, { error: "Internal error" });
    }
  }
}
