// Shape of the shared Y.Doc behind every pad. Imported by both the browser and
// the Node server, so relative imports must keep their `.ts` extension.
import type * as Y from "yjs";
import type { LanguageId } from "./languages.ts";

/** The person whose browser is currently running the pad's code. */
export type ActiveRun = { by: string; clientId: number };

export type PadMeta = {
  language: LanguageId;
  running: ActiveRun | null;
  runCount: number;
};

export type TerminalEntry =
  | {
      type: "run";
      id: number;
      by: string;
      language: LanguageId;
      at: number;
    }
  | { type: "stdout" | "stderr"; text: string }
  | {
      type: "exit";
      code: number | null;
      durationMs: number;
      timedOut: boolean;
      stopped: boolean;
      truncated: boolean;
    };

const MAX_TERMINAL_ENTRIES = 2_000;

export const metaMap = (doc: Y.Doc) =>
  doc.getMap<PadMeta[keyof PadMeta]>("meta");

export const codeText = (doc: Y.Doc, language: LanguageId) =>
  doc.getText(`code:${language}`);

export const terminalArray = (doc: Y.Doc) =>
  doc.getArray<TerminalEntry>("terminal");

/** Excalidraw elements keyed by element id. */
export const drawingMap = <T>(doc: Y.Doc) => doc.getMap<T>("drawing");

export function readMeta(doc: Y.Doc): PadMeta {
  const meta = metaMap(doc);
  return {
    language: meta.get("language") as LanguageId,
    running: meta.get("running") as ActiveRun | null,
    runCount: meta.get("runCount") as number,
  };
}

/** Appends to the terminal, dropping the oldest entries past the cap. */
export function appendTerminal(doc: Y.Doc, entries: TerminalEntry[]) {
  const terminal = terminalArray(doc);
  terminal.push(entries);
  const overflow = terminal.length - MAX_TERMINAL_ENTRIES;
  if (overflow > 0) terminal.delete(0, overflow);
}

/** Room codes: 6 chars, no lookalikes (0/O, 1/I/L). */
const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const ROOM_CODE_PATTERN = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

export function generateRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  // 256 % 31 leaves a negligible bias, fine for a throwaway pad code.
  return Array.from(
    bytes,
    (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length],
  ).join("");
}
