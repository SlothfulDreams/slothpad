// Shape of the shared Y.Doc behind every pad. Imported by both the browser and
// the Node server, so relative imports must keep their `.ts` extension.
import type * as Y from "yjs";
import type { LanguageId } from "./languages.ts";

export type PadMeta = {
  /** Languages this server can run, in menu order. */
  languages: LanguageId[];
  language: LanguageId;
  /** Display name of whoever started the current run, or null when idle. */
  runningBy: string | null;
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
      truncated: boolean;
    }
  | { type: "error"; text: string };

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
    languages: meta.get("languages") as LanguageId[],
    language: meta.get("language") as LanguageId,
    runningBy: meta.get("runningBy") as string | null,
  };
}

/** Room codes: 6 chars, no lookalikes (0/O, 1/I/L). */
export const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const ROOM_CODE_PATTERN = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
