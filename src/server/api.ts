import type { IncomingMessage, ServerResponse } from "node:http";
import { ROOM_CODE_PATTERN } from "../lib/pad-doc.ts";
import {
  createRoom,
  getRoom,
  RoomLimitError,
  UnsupportedLanguageError,
} from "./rooms.ts";

const MAX_BODY_BYTES = 1024;
const MAX_NAME_LENGTH = 40;

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function send(res: ServerResponse, status: number, body?: unknown) {
  if (body === undefined) {
    res.writeHead(status);
    res.end();
    return;
  }
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "Body too large");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

function parseName(body: unknown): string {
  const name =
    typeof body === "object" && body !== null && "name" in body
      ? body.name
      : undefined;
  if (typeof name !== "string") throw new HttpError(400, "name is required");
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_NAME_LENGTH) {
    throw new HttpError(400, `name must be 1-${MAX_NAME_LENGTH} characters`);
  }
  return trimmed;
}

/**
 *   POST /rooms             → 201 { code }
 *   POST /rooms/:code/run   → 202, output streams into the pad's terminal
 */
export async function handleApi(
  req: IncomingMessage,
  res: ServerResponse,
  clientOrigin: string,
): Promise<void> {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  res.setHeader("access-control-allow-origin", clientOrigin);
  res.setHeader("vary", "origin");

  try {
    if (req.method === "OPTIONS") {
      res.setHeader("access-control-allow-methods", "POST");
      res.setHeader("access-control-allow-headers", "content-type");
      send(res, 204);
      return;
    }

    if (pathname === "/rooms" && req.method === "POST") {
      const room = createRoom();
      send(res, 201, { code: room.code });
      return;
    }

    const runMatch = /^\/rooms\/([^/]+)\/run$/.exec(pathname);
    if (runMatch && req.method === "POST") {
      const code = runMatch[1];
      const room = ROOM_CODE_PATTERN.test(code) ? getRoom(code) : undefined;
      if (!room) throw new HttpError(404, "Pad not found");
      const name = parseName(await readJson(req));
      if (!room.startRun(name)) {
        throw new HttpError(409, "Code is already running");
      }
      send(res, 202, { ok: true });
      return;
    }

    throw new HttpError(404, "Not found");
  } catch (error) {
    if (error instanceof HttpError) {
      send(res, error.status, { error: error.message });
    } else if (error instanceof UnsupportedLanguageError) {
      send(res, 400, { error: error.message });
    } else if (error instanceof RoomLimitError) {
      send(res, 503, { error: error.message });
    } else {
      console.error(error);
      send(res, 500, { error: "Internal error" });
    }
  }
}
