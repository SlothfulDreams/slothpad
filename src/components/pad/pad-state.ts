"use client";

import { useEffect, useState } from "react";
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import {
  metaMap,
  type PadMeta,
  readMeta,
  type TerminalEntry,
  terminalArray,
} from "@/lib/pad-doc";

export type PeerUser = { name: string; color: string; colorLight: string };

/** Whiteboard cursor, in Excalidraw scene coordinates. */
export type PeerPointer = {
  x: number;
  y: number;
  tool: "pointer" | "laser";
  button: "up" | "down";
};

export type PeerState = { user?: PeerUser; pointer?: PeerPointer | null };

export type Peer = PeerUser & { clientId: number; isSelf: boolean };

export function usePadMeta(doc: Y.Doc): PadMeta {
  const [meta, setMeta] = useState(() => readMeta(doc));
  useEffect(() => {
    const map = metaMap(doc);
    const update = () => setMeta(readMeta(doc));
    map.observe(update);
    return () => map.unobserve(update);
  }, [doc]);
  return meta;
}

export function useTerminal(doc: Y.Doc): TerminalEntry[] {
  const [entries, setEntries] = useState(() => terminalArray(doc).toArray());
  useEffect(() => {
    const terminal = terminalArray(doc);
    const update = () => setEntries(terminal.toArray());
    terminal.observe(update);
    return () => terminal.unobserve(update);
  }, [doc]);
  return entries;
}

const readPeers = (awareness: Awareness): Peer[] =>
  [...(awareness.getStates() as Map<number, PeerState>)]
    .filter(([, state]) => state.user)
    .map(([clientId, state]) => ({
      ...(state.user as PeerUser),
      clientId,
      isSelf: clientId === awareness.clientID,
    }))
    .sort((a, b) => Number(b.isSelf) - Number(a.isSelf));

export function usePeers(awareness: Awareness): Peer[] {
  const [peers, setPeers] = useState(() => readPeers(awareness));
  useEffect(() => {
    const update = () => setPeers(readPeers(awareness));
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [awareness]);
  return peers;
}

/** Cursor colours, picked to read on both the light editor and the board. */
const PEER_COLORS = [
  "#d9774b",
  "#3e8e7e",
  "#7b61c4",
  "#c9962a",
  "#c45c7c",
  "#3f7fbf",
  "#6f9a3c",
  "#a0522d",
];

/** The colour fewest people in the pad are already using. */
export function pickPeerColor(awareness: Awareness): string {
  const used = readPeers(awareness).map((peer) => peer.color);
  const count = (color: string) => used.filter((c) => c === color).length;
  return PEER_COLORS.reduce((best, color) =>
    count(color) < count(best) ? color : best,
  );
}
