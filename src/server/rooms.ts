import { randomInt } from "node:crypto";
import * as decoding from "lib0/decoding";
import * as encoding from "lib0/encoding";
import { WebSocket } from "ws";
import * as awarenessProtocol from "y-protocols/awareness";
import * as syncProtocol from "y-protocols/sync";
import * as Y from "yjs";
import { LANGUAGES } from "../lib/languages.ts";
import {
  codeText,
  metaMap,
  ROOM_CODE_ALPHABET,
  readMeta,
  type TerminalEntry,
  terminalArray,
} from "../lib/pad-doc.ts";
import { availableLanguages, execute } from "./runner.ts";

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

/** A pad with nobody connected is thrown away after this long. */
const IDLE_TTL_MS = 30 * 60_000;
const MAX_ROOMS = 200;
const MAX_TERMINAL_ENTRIES = 2_000;
const PING_INTERVAL_MS = 30_000;
const OUTPUT_FLUSH_MS = 50;

const SERVER_ORIGIN = Symbol("server");

export class RoomLimitError extends Error {}
export class UnsupportedLanguageError extends Error {}

export class Room {
  readonly code: string;
  readonly doc = new Y.Doc();
  readonly awareness = new awarenessProtocol.Awareness(this.doc);
  /** Each connection and the awareness client ids it controls. */
  private readonly conns = new Map<WebSocket, Set<number>>();
  private idleTimer: NodeJS.Timeout | undefined;
  private runAbort: AbortController | null = null;
  private runCount = 0;

  constructor(code: string) {
    this.code = code;
    this.awareness.setLocalState(null);

    const languages = availableLanguages();
    this.doc.transact(() => {
      const meta = metaMap(this.doc);
      meta.set("languages", languages);
      meta.set("language", languages[0]);
      meta.set("runningBy", null);
      for (const id of languages) {
        codeText(this.doc, id).insert(0, LANGUAGES[id].template);
      }
    }, SERVER_ORIGIN);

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
        const controlled =
          origin instanceof WebSocket ? this.conns.get(origin) : undefined;
        if (controlled) {
          for (const id of added) controlled.add(id);
          for (const id of removed) controlled.delete(id);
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

  /** Runs the pad's current code. Returns false if a run is already going. */
  startRun(by: string): boolean {
    if (this.runAbort) return false;
    // Any client can write `meta.language`, so check it before trusting it.
    const { language } = readMeta(this.doc);
    if (!availableLanguages().includes(language)) {
      throw new UnsupportedLanguageError(`Can't run language "${language}"`);
    }
    const source = codeText(this.doc, language).toString();
    const abort = new AbortController();
    this.runAbort = abort;
    this.runCount += 1;

    this.doc.transact(() => {
      metaMap(this.doc).set("runningBy", by);
      this.appendTerminal([
        { type: "run", id: this.runCount, by, language, at: Date.now() },
      ]);
    }, SERVER_ORIGIN);

    let pending: TerminalEntry[] = [];
    let flushTimer: NodeJS.Timeout | undefined;
    const flush = () => {
      flushTimer = undefined;
      if (pending.length === 0) return;
      const entries = pending;
      pending = [];
      this.doc.transact(() => this.appendTerminal(entries), SERVER_ORIGIN);
    };

    execute(language, source, {
      signal: abort.signal,
      onOutput: (stream, text) => {
        const last = pending.at(-1);
        if (last?.type === stream) last.text += text;
        else pending.push({ type: stream, text });
        flushTimer ??= setTimeout(flush, OUTPUT_FLUSH_MS);
      },
    })
      .then((result) => {
        pending.push({ type: "exit", ...result });
      })
      .catch((error: unknown) => {
        console.error(`[${this.code}] run failed`, error);
        pending.push({
          type: "error",
          text: error instanceof Error ? error.message : String(error),
        });
      })
      .finally(() => {
        clearTimeout(flushTimer);
        this.runAbort = null;
        if (abort.signal.aborted) return;
        this.doc.transact(() => {
          flush();
          metaMap(this.doc).set("runningBy", null);
        }, SERVER_ORIGIN);
      });

    return true;
  }

  private appendTerminal(entries: TerminalEntry[]) {
    const terminal = terminalArray(this.doc);
    terminal.push(entries);
    const overflow = terminal.length - MAX_TERMINAL_ENTRIES;
    if (overflow > 0) terminal.delete(0, overflow);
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
      if (ws.readyState === WebSocket.OPEN) ws.send(message);
    }
  }

  private scheduleExpiry() {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      rooms.delete(this.code);
      this.runAbort?.abort();
      this.awareness.destroy();
      this.doc.destroy();
      console.log(`[${this.code}] expired`);
    }, IDLE_TTL_MS);
  }
}

const rooms = new Map<string, Room>();

export function createRoom(): Room {
  if (rooms.size >= MAX_ROOMS) {
    throw new RoomLimitError("Too many active pads, try again later");
  }
  let code: string;
  do {
    code = Array.from(
      { length: 6 },
      () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
    ).join("");
  } while (rooms.has(code));
  const room = new Room(code);
  rooms.set(code, room);
  return room;
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code);
}
