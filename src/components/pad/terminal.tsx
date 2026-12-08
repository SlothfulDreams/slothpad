"use client";

import { useEffect, useRef } from "react";
import type * as Y from "yjs";
import { LANGUAGES } from "@/lib/languages";
import { type TerminalEntry, terminalArray } from "@/lib/pad-doc";
import { useTerminal } from "./pad-state";

type Props = {
  doc: Y.Doc;
  runningBy: string | null;
  runError: string | null;
};

const time = (at: number) =>
  new Date(at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

function Entry({ entry }: { entry: TerminalEntry }) {
  switch (entry.type) {
    case "run":
      return (
        <div className="mt-3 mb-1 text-wave first:mt-0">
          ── Run #{entry.id} · {LANGUAGES[entry.language].label} · {entry.by} ·{" "}
          {time(entry.at)}
        </div>
      );
    case "stdout":
      return <span>{entry.text}</span>;
    case "stderr":
      return <span className="text-[#f0a58c]">{entry.text}</span>;
    case "error":
      return <div className="text-[#f0a58c]">✗ {entry.text}</div>;
    case "exit": {
      const ok = entry.code === 0 && !entry.timedOut;
      const status = entry.timedOut
        ? "timed out"
        : entry.code === null
          ? "killed"
          : `exited ${entry.code}`;
      return (
        <div className={ok ? "text-[#9fd3b5]" : "text-[#f0a58c]"}>
          {ok ? "✓" : "✗"} {status} · {entry.durationMs} ms
          {entry.truncated && (
            <span className="text-wave"> · output cut off at 64 KB</span>
          )}
        </div>
      );
    }
  }
}

export function Terminal({ doc, runningBy, runError }: Props) {
  const entries = useTerminal(doc);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll whenever output grows
  useEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [entries]);

  const clear = () => {
    const terminal = terminalArray(doc);
    terminal.delete(0, terminal.length);
  };

  return (
    <section
      aria-label="Program output"
      className="flex min-h-0 flex-1 flex-col bg-deep text-foam"
    >
      <div className="flex h-10 shrink-0 items-center gap-3 border-b border-abyss px-4 text-xs">
        <span className="font-medium tracking-wide text-ciel uppercase">
          Output
        </span>
        {runningBy && (
          <span className="flex items-center gap-1.5 text-wave">
            <span className="size-1.5 animate-pulse rounded-full bg-[#9fd3b5]" />
            Running for {runningBy}…
          </span>
        )}
        {runError && <span className="text-[#f0a58c]">{runError}</span>}
        <button
          type="button"
          onClick={clear}
          disabled={entries.length === 0}
          className="ml-auto rounded px-2 py-1 text-wave transition hover:bg-abyss hover:text-foam disabled:opacity-40"
        >
          Clear
        </button>
      </div>
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
        className="min-h-0 flex-1 overflow-auto px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words"
        aria-live="polite"
      >
        {entries.length === 0 ? (
          <p className="text-wave">
            Press Run or ⌘/Ctrl + Enter to run the code.
            {"\n"}Everyone in the pad sees the same output.
          </p>
        ) : (
          entries.map((entry, i) => (
            // Entries are append-only (or cleared all at once), so the index is stable.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <Entry key={i} entry={entry} />
          ))
        )}
      </div>
    </section>
  );
}
