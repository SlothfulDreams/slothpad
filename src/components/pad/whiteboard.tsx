"use client";

import "@excalidraw/excalidraw/index.css";
import {
  CaptureUpdateAction,
  Excalidraw,
  reconcileElements,
} from "@excalidraw/excalidraw";
import type { RemoteExcalidrawElement } from "@excalidraw/excalidraw/data/reconcile";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type {
  Collaborator,
  ExcalidrawImperativeAPI,
  SocketId,
} from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import { drawingMap } from "@/lib/pad-doc";
import type { PeerState } from "./pad-state";

const POINTER_THROTTLE_MS = 40;

type Props = { doc: Y.Doc; awareness: Awareness };

const elementsOf = (doc: Y.Doc) => drawingMap<OrderedExcalidrawElement>(doc);

/** Fractional indices are designed to sort with plain string comparison. */
const byIndex = (a: OrderedExcalidrawElement, b: OrderedExcalidrawElement) =>
  a.index < b.index ? -1 : a.index > b.index ? 1 : 0;

/**
 * Shared Excalidraw board. Each element lives in a Y.Map keyed by id; an edit
 * bumps the element's `version`, which is how both directions spot changes.
 */
export default function Whiteboard({ doc, awareness }: Props) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  // `synced` holds the version of each element last written to or read from the doc.
  const [{ initialElements, synced }] = useState(() => {
    const initial = [...elementsOf(doc).values()].sort(byIndex);
    return {
      initialElements: initial,
      synced: new Map(initial.map((el) => [el.id, el.version])),
    };
  });
  const lastPointerAt = useRef(0);

  const pushLocalChanges = (scene: readonly OrderedExcalidrawElement[]) => {
    const changed = scene.filter(
      (el) => el.version > (synced.get(el.id) ?? -1),
    );
    if (changed.length === 0) return;
    const map = elementsOf(doc);
    doc.transact(() => {
      for (const el of changed) {
        map.set(el.id, el);
        synced.set(el.id, el.version);
      }
    });
  };

  // Remote edits → scene.
  useEffect(() => {
    if (!api) return;
    const map = elementsOf(doc);
    const apply = (remote: OrderedExcalidrawElement[]) => {
      for (const el of remote) synced.set(el.id, el.version);
      api.updateScene({
        elements: reconcileElements(
          api.getSceneElementsIncludingDeleted(),
          remote as RemoteExcalidrawElement[],
          api.getAppState(),
        ),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };
    const onChange = (
      event: Y.YMapEvent<OrderedExcalidrawElement>,
      transaction: Y.Transaction,
    ) => {
      if (transaction.local) return;
      apply(
        [...event.keysChanged].flatMap((id) => {
          const el = map.get(id);
          return el ? [el] : [];
        }),
      );
    };
    // Catch up on anything that arrived before the editor was ready.
    apply([...map.values()]);
    map.observe(onChange);
    return () => map.unobserve(onChange);
  }, [api, doc, synced]);

  // Everyone else's cursor on the board.
  useEffect(() => {
    if (!api) return;
    const update = () => {
      const collaborators = new Map<SocketId, Collaborator>();
      for (const [clientId, state] of awareness.getStates() as Map<
        number,
        PeerState
      >) {
        if (clientId === awareness.clientID || !state.user || !state.pointer) {
          continue;
        }
        const id = String(clientId) as SocketId;
        const { x, y, tool, button } = state.pointer;
        collaborators.set(id, {
          id,
          socketId: id,
          username: state.user.name,
          pointer: { x, y, tool },
          button,
          color: { background: state.user.color, stroke: state.user.color },
        });
      }
      api.updateScene({ collaborators });
    };
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [api, awareness]);

  // Hide our cursor from others once we leave the board.
  useEffect(
    () => () => awareness.setLocalStateField("pointer", null),
    [awareness],
  );

  return (
    <div className="h-full">
      <Excalidraw
        excalidrawAPI={setApi}
        initialData={{
          elements: initialElements,
          appState: {
            viewBackgroundColor: "#f9fbfd",
            currentItemStrokeColor: "#2e3a46",
          },
        }}
        isCollaborating
        onChange={pushLocalChanges}
        onPointerUpdate={({ pointer, button }) => {
          const now = performance.now();
          if (now - lastPointerAt.current < POINTER_THROTTLE_MS) return;
          lastPointerAt.current = now;
          awareness.setLocalStateField("pointer", {
            x: pointer.x,
            y: pointer.y,
            tool: pointer.tool,
            button,
          });
        }}
        UIOptions={{
          canvasActions: { loadScene: false, saveToActiveFile: false },
          tools: { image: false },
        }}
      />
    </div>
  );
}
