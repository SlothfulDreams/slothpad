"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LANGUAGE_IDS, LANGUAGES, type LanguageId } from "@/lib/languages";
import { metaMap } from "@/lib/pad-doc";
import { CodeEditor } from "./code-editor";
import { pickPeerColor, usePadMeta, usePeers } from "./pad-state";
import { Participants } from "./participants";
import { Terminal } from "./terminal";
import type { ConnectionStatus, PadSession } from "./use-pad-connection";
import { usePadRunner } from "./use-pad-runner";

type Props = {
  code: string;
  session: PadSession;
  status: ConnectionStatus;
  name: string;
  onRename: () => void;
};

// Excalidraw is large; only load it once someone opens the board.
const Whiteboard = dynamic(() => import("./whiteboard"), {
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-ocean">
      Loading whiteboard…
    </div>
  ),
});

type Tab = "code" | "whiteboard";

const MIN_SPLIT = 30;
const MAX_SPLIT = 80;

export function Workspace({ code, session, status, name, onRename }: Props) {
  const { doc, provider } = session;
  const { awareness } = provider;
  const meta = usePadMeta(doc);
  const peers = usePeers(awareness);
  const [color] = useState(() => pickPeerColor(awareness));
  const [split, setSplit] = useState(62);
  const [tab, setTab] = useState<Tab>("code");
  const main = useRef<HTMLDivElement>(null);

  useEffect(() => {
    awareness.setLocalStateField("user", {
      name,
      color,
      colorLight: `${color}33`,
    });
  }, [awareness, name, color]);

  const { run, stop } = usePadRunner(doc, name);

  // ⌘/Ctrl+Enter runs from anywhere, including inside the editor.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        event.stopPropagation();
        run();
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [run]);

  const setLanguage = (language: LanguageId) =>
    metaMap(doc).set("language", language);

  const resize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = main.current?.getBoundingClientRect();
    if (!rect) return;
    const percent = ((event.clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, percent)));
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 bg-ocean px-4 text-sm text-foam">
        <Link
          href="/"
          className="font-mono font-semibold tracking-tight text-foam/90 hover:text-foam"
        >
          slothpad
        </Link>
        <CopyLink code={code} />
        <span className="mx-1 h-6 w-px bg-wave/40" />
        <label htmlFor="pad-language" className="sr-only">
          Language
        </label>
        <select
          id="pad-language"
          value={meta.language}
          onChange={(e) => setLanguage(e.target.value as LanguageId)}
          className="h-8 rounded-md border border-wave/50 bg-deep/30 pr-7 pl-2.5 text-sm text-foam focus:border-foam focus:outline-none [&>option]:text-ink"
        >
          {LANGUAGE_IDS.map((id) => (
            <option key={id} value={id}>
              {LANGUAGES[id].label}
            </option>
          ))}
        </select>
        {stop ? (
          <button
            type="button"
            onClick={stop}
            className="flex h-8 items-center gap-2 rounded-md bg-coral px-3.5 font-medium text-white shadow-sm transition hover:brightness-110 active:translate-y-px"
          >
            <span
              aria-hidden="true"
              className="size-2.5 rounded-[2px] bg-current"
            />
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={run}
            disabled={meta.running !== null}
            title="Run (⌘/Ctrl + Enter)"
            className="flex h-8 items-center gap-2 rounded-md bg-foam px-3.5 font-medium text-ocean shadow-sm transition hover:bg-white active:translate-y-px disabled:opacity-60"
          >
            <svg
              viewBox="0 0 12 12"
              aria-hidden="true"
              className="size-3 fill-current"
            >
              <path d="M3 1.8v8.4a.6.6 0 0 0 .9.5l6.7-4.2a.6.6 0 0 0 0-1L3.9 1.3a.6.6 0 0 0-.9.5Z" />
            </svg>
            {meta.running ? "Running…" : "Run"}
          </button>
        )}

        <div className="ml-auto flex items-center gap-4">
          <Participants peers={peers} onRename={onRename} />
          <ConnectionBadge status={status} />
        </div>
      </header>

      <div
        ref={main}
        className="flex min-h-0 flex-1 flex-col md:flex-row"
        style={{ "--split": `${split}%` } as React.CSSProperties}
      >
        <section className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-none md:basis-(--split)">
          <div
            role="tablist"
            aria-label="Workspace"
            className="flex h-10 shrink-0 items-stretch gap-1 border-b border-line bg-mist px-2"
          >
            <TabButton
              id="code"
              active={tab}
              onSelect={setTab}
              label={LANGUAGES[meta.language].file}
              mono
            />
            <TabButton
              id="whiteboard"
              active={tab}
              onSelect={setTab}
              label="Whiteboard"
            />
          </div>
          {/* The editor stays mounted so its scroll position and undo history survive tab switches. */}
          <div
            role="tabpanel"
            id="panel-code"
            aria-labelledby="tab-code"
            hidden={tab !== "code"}
            className="min-h-0 flex-1"
          >
            <CodeEditor
              doc={doc}
              awareness={awareness}
              language={meta.language}
            />
          </div>
          {tab === "whiteboard" && (
            <div
              role="tabpanel"
              id="panel-whiteboard"
              aria-labelledby="tab-whiteboard"
              className="min-h-0 flex-1"
            >
              <Whiteboard doc={doc} awareness={awareness} />
            </div>
          )}
        </section>

        {/* biome-ignore lint/a11y/useSemanticElements: a focusable resize handle is a widget separator, which <hr> can't be */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={Math.round(split)}
          aria-valuemin={MIN_SPLIT}
          aria-valuemax={MAX_SPLIT}
          tabIndex={0}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={resize}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft")
              setSplit((s) => Math.max(MIN_SPLIT, s - 2));
            if (e.key === "ArrowRight")
              setSplit((s) => Math.min(MAX_SPLIT, s + 2));
          }}
          className="hidden w-1.5 shrink-0 cursor-col-resize bg-line transition-colors hover:bg-ciel focus-visible:bg-wave focus-visible:outline-none md:block"
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Terminal doc={doc} runningBy={meta.running?.by ?? null} />
        </div>
      </div>
    </div>
  );
}

function TabButton({
  id,
  active,
  onSelect,
  label,
  mono = false,
}: {
  id: Tab;
  active: Tab;
  onSelect: (tab: Tab) => void;
  label: string;
  mono?: boolean;
}) {
  const selected = id === active;
  return (
    <button
      type="button"
      role="tab"
      id={`tab-${id}`}
      aria-controls={`panel-${id}`}
      aria-selected={selected}
      onClick={() => onSelect(id)}
      className={`-mb-px border-b-2 px-3 text-xs transition ${mono ? "font-mono" : "font-medium"} ${
        selected
          ? "border-ocean text-ink"
          : "border-transparent text-ocean hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
}

function CopyLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(
          `${window.location.origin}/${code}`,
        );
        setCopied(true);
      }}
      title="Copy invite link"
      className="flex h-8 items-center gap-2 rounded-md bg-deep/40 px-2.5 transition hover:bg-deep/70"
    >
      <span className="font-mono tracking-[0.2em]">{code}</span>
      <span className="text-xs text-ciel">
        {copied ? "Copied" : "Copy link"}
      </span>
    </button>
  );
}

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connected: "Live",
  connecting: "Connecting…",
  disconnected: "Offline. Reconnecting…",
  missing: "Pad closed",
};

function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-ciel">
      <span
        className={`size-2 rounded-full ${
          status === "connected" ? "bg-[#9fd3b5]" : "animate-pulse bg-[#f0c48c]"
        }`}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}
