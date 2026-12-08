"use client";

import { useEffect, useState } from "react";
import type * as Y from "yjs";
import {
  appendTerminal,
  codeText,
  metaMap,
  readMeta,
  type TerminalEntry,
} from "@/lib/pad-doc";
import { type RunHandle, runInBrowser } from "./run/run-in-browser";

const MAX_OUTPUT_BYTES = 64 * 1024;
const OUTPUT_FLUSH_MS = 50;

type OutputEntry = Extract<TerminalEntry, { type: "stdout" | "stderr" }>;

/**
 * Runs the pad's code in this browser and streams the output into the shared
 * terminal. `stop` is set while this client is the one running.
 */
export function usePadRunner(doc: Y.Doc, name: string) {
  const [active, setActive] = useState<RunHandle | null>(null);

  // Leaving the pad mid-run stops the program.
  useEffect(() => (active ? () => active.stop() : undefined), [active]);

  const run = () => {
    const { language, running, runCount } = readMeta(doc);
    if (running) return;
    const meta = metaMap(doc);
    doc.transact(() => {
      meta.set("running", { by: name, clientId: doc.clientID });
      meta.set("runCount", runCount + 1);
      appendTerminal(doc, [
        { type: "run", id: runCount + 1, by: name, language, at: Date.now() },
      ]);
    });

    // Batched so a chatty program doesn't send one doc update per line.
    let pending: OutputEntry[] = [];
    let flushTimer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      flushTimer = undefined;
      if (pending.length === 0) return;
      appendTerminal(doc, pending);
      pending = [];
    };

    let remaining = MAX_OUTPUT_BYTES;
    let truncated = false;
    const handle = runInBrowser(
      language,
      codeText(doc, language).toString(),
      (stream, text) => {
        const bytes = new TextEncoder().encode(text);
        const accepted =
          bytes.length <= remaining
            ? text
            : new TextDecoder().decode(bytes.subarray(0, remaining));
        if (bytes.length > remaining) truncated = true;
        remaining -= Math.min(remaining, bytes.length);
        if (accepted) {
          const last = pending.at(-1);
          if (last?.type === stream) last.text += accepted;
          else pending.push({ type: stream, text: accepted });
          flushTimer ??= setTimeout(flush, OUTPUT_FLUSH_MS);
        }
        return !truncated;
      },
    );
    setActive(handle);

    void handle.done.then((outcome) => {
      clearTimeout(flushTimer);
      doc.transact(() => {
        flush();
        appendTerminal(doc, [{ type: "exit", ...outcome, truncated }]);
        meta.set("running", null);
      });
      setActive(null);
    });
  };

  return { run, stop: active?.stop ?? null };
}
