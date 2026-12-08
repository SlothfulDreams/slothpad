"use client";

import dynamic from "next/dynamic";

// The pad is browser-only: Yjs sockets, CodeMirror and Excalidraw all need `window`.
export const PadLoader = dynamic(() => import("./pad-room"), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 items-center justify-center text-sm text-ocean">
      Loading pad…
    </div>
  ),
});
