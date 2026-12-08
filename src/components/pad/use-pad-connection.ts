"use client";

import { useEffect, useState } from "react";
import { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";
import { PAD_WS_URL } from "@/lib/pad-server";

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  /** The server closed with 4404: the pad doesn't exist (or expired). */
  | "missing";

export type PadSession = { doc: Y.Doc; provider: WebsocketProvider };

/** Joins a pad. `session` is set once the first sync with the server finishes. */
export function usePadConnection(code: string) {
  const [session, setSession] = useState<PadSession | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");

  useEffect(() => {
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(PAD_WS_URL, code, doc, {
      disableBc: true,
    });

    const onStatus = (event: {
      status: Exclude<ConnectionStatus, "missing">;
    }) => setStatus(event.status);
    const onSync = (synced: boolean) => {
      if (synced) setSession({ doc, provider });
    };
    const onClosed = () => setStatus("missing");

    provider.on("status", onStatus);
    provider.on("sync", onSync);
    provider.on("closed", onClosed);

    return () => {
      provider.off("status", onStatus);
      provider.off("sync", onSync);
      provider.off("closed", onClosed);
      provider.destroy();
      doc.destroy();
      setSession(null);
      setStatus("connecting");
    };
  }, [code]);

  return { session, status };
}
