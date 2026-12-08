import * as decoding from "lib0/decoding";
import * as encoding from "lib0/encoding";
// Type-only: on Vercel the socket comes from @vercel/functions' own copy of `ws`.
import type { WebSocket } from "ws";
import * as awarenessProtocol from "y-protocols/awareness";
import * as syncProtocol from "y-protocols/sync";
import * as Y from "yjs";
import { LANGUAGE_IDS, LANGUAGES } from "../lib/languages.ts";
import { codeText, metaMap, readMeta } from "../lib/pad-doc.ts";

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

/** A pad with nobody connected is thrown away after this long. */
const IDLE_TTL_MS = 30 * 60_000;
const MAX_ROOMS = 200;
const PING_INTERVAL_MS = 30_000;
const WS_OPEN = 1;

export class RoomLimitError extends Error {}

/**
 * The starting state of every pad (templates + default meta), written by a fixed
 * client id so every server instance produces byte-identical items. A client
 * reconnecting to a fresh instance then merges its copy without duplicating text.
 */
const SEED_UPDATE = (() => {
  const seed = new Y.Doc();
  seed.clientID = 0;
  seed.transact(() => {
    const meta = metaMap(seed);
    meta.set("language", LANGUAGE_IDS[0]);
    meta.set("running", null);
    meta.set("runCount", 0);
    for (const id of LANGUAGE_IDS) {
      codeText(seed, id).insert(0, LANGUAGES[id].template);
    }
  });
  return Y.encodeStateAsUpdate(seed);
})();

export class Room {
  readonly code: string;
  readonly doc = new Y.Doc();
  readonly awareness = new awarenessProtocol.Awareness(this.doc);
  /** Each connection and the awareness client ids it controls. */
  private readonly conns = new Map<WebSocket, Set<number>>();
  private idleTimer: NodeJS.Timeout | undefined;

  constructor(code: string) {
    this.code = code;
    this.awareness.setLocalState(null);

    Y.applyUpdate(this.doc, SEED_UPDATE);

    this.doc.on("update", (update: Uint8Array) => {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      this.broadcast(encoding.toUint8Array(encoder));
    });

    this.awareness.on(
      "update",
      (
        {
          added,
          updated,
          removed,
        }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown,
      ) => {
        const controlled = this.conns.get(origin as WebSocket);
        if (controlled) {
          for (const id of added) controlled.add(id);
          for (const id of removed) controlled.delete(id);
        }
        // Code runs in the runner's browser. If they leave mid-run (closed tab,
        // dropped connection, presence timeout), unblock Run for everyone else.
        const { running } = readMeta(this.doc);
        if (running && removed.includes(running.clientId)) {
          metaMap(this.doc).set("running", null);
        }
        const changed = [...added, ...updated, ...removed];
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed),
        );
        this.broadcast(encoding.toUint8Array(encoder));
      },
    );

    this.scheduleExpiry();
  }

  connect(ws: WebSocket) {
    clearTimeout(this.idleTimer);
    this.conns.set(ws, new Set());
    ws.binaryType = "arraybuffer";

    let alive = true;
    const ping = setInterval(() => {
      if (!alive) {
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, PING_INTERVAL_MS);
    ws.on("pong", () => {
      alive = true;
    });

    ws.on("message", (data: ArrayBuffer) => {
      try {
        this.handleMessage(ws, new Uint8Array(data));
      } catch (error) {
        console.error(`[${this.code}] malformed message`, error);
        ws.close(4400, "Malformed message");
      }
    });
    ws.on("close", () => {
      clearInterval(ping);
      this.disconnect(ws);
    });

    const syncEncoder = encoding.createEncoder();
    encoding.writeVarUint(syncEncoder, MESSAGE_SYNC);
    syncProtocol.writeSyncStep1(syncEncoder, this.doc);
    ws.send(encoding.toUint8Array(syncEncoder));

    const states = this.awareness.getStates();
    if (states.size > 0) {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
          ...states.keys(),
        ]),
      );
      ws.send(encoding.toUint8Array(encoder));
    }
  }

  private handleMessage(ws: WebSocket, message: Uint8Array) {
    const decoder = decoding.createDecoder(message);
    const type = decoding.readVarUint(decoder);
    if (type === MESSAGE_SYNC) {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      syncProtocol.readSyncMessage(decoder, encoder, this.doc, ws);
      if (encoding.length(encoder) > 1) ws.send(encoding.toUint8Array(encoder));
    } else if (type === MESSAGE_AWARENESS) {
      awarenessProtocol.applyAwarenessUpdate(
        this.awareness,
        decoding.readVarUint8Array(decoder),
        ws,
      );
    } else {
      throw new Error(`Unknown message type ${type}`);
    }
  }

  private disconnect(ws: WebSocket) {
    const controlled = this.conns.get(ws);
    if (!controlled) return;
    this.conns.delete(ws);
    awarenessProtocol.removeAwarenessStates(
      this.awareness,
      [...controlled],
      null,
    );
    if (this.conns.size === 0) this.scheduleExpiry();
  }

  private broadcast(message: Uint8Array) {
    for (const ws of this.conns.keys()) {
      if (ws.readyState === WS_OPEN) ws.send(message);
    }
  }

  private scheduleExpiry() {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      rooms.delete(this.code);
      this.awareness.destroy();
      this.doc.destroy();
      console.log(`[${this.code}] expired`);
    }, IDLE_TTL_MS);
  }
}

const rooms = new Map<string, Room>();

/** Pads are created on first connect; the code is picked by the browser. */
export function getOrCreateRoom(code: string): Room {
  const existing = rooms.get(code);
  if (existing) return existing;
  if (rooms.size >= MAX_ROOMS) {
    throw new RoomLimitError("Too many active pads, try again later");
  }
  const room = new Room(code);
  rooms.set(code, room);
  return room;
}
