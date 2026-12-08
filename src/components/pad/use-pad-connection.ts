"use client";

import { useEffect, useState } from "react";
import { WebsocketProvider } from "y-websocket";
import * as Y from "yjs";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

export type PadSession = { doc: Y.Doc; provider: WebsocketProvider };

/** Joins a pad. `session` is set once the first sync with the server finishes. */
export function usePadConnection(code: string) {
  const [session, setSession] = useState<PadSession | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");

  useEffect(() => {
    const doc = new Y.Doc();
    // Same origin: app/ws/[code]/route.ts on Vercel, proxied to the local pad server in dev.
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const provider = new WebsocketProvider(
      `${protocol}://${window.location.host}/ws`,
      code,
      doc,
      { disableBc: true },
    );

    const onStatus = (event: { status: ConnectionStatus }) =>
      setStatus(event.status);
    const onSync = (synced: boolean) => {
      if (synced) setSession({ doc, provider });
    };

    provider.on("status", onStatus);
    provider.on("sync", onSync);

    return () => {
      provider.off("status", onStatus);
      provider.off("sync", onSync);
      provider.destroy();
      doc.destroy();
      setSession(null);
      setStatus("connecting");
    };
  }, [code]);

  return { session, status };
}
