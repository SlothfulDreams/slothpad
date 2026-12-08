"use client";

import { indentWithTab } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import { yCollab } from "y-codemirror.next";
import type { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";
import type { LanguageId } from "@/lib/languages";
import { codeText } from "@/lib/pad-doc";
import { languageSupport, padEditorTheme } from "./editor-setup";

type Props = { doc: Y.Doc; awareness: Awareness; language: LanguageId };

/** CodeMirror bound to the pad's shared text for `language`. */
export function CodeEditor({ doc, awareness, language }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const ytext = codeText(doc, language);
    // Tracks only this client's edits, so undo never reverts other people's typing.
    const undoManager = new Y.UndoManager(ytext);
    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc: ytext.toString(),
        extensions: [
          basicSetup,
          keymap.of([indentWithTab]),
          languageSupport(language),
          padEditorTheme,
          yCollab(ytext, awareness, { undoManager }),
        ],
      }),
    });
    return () => {
      view.destroy();
      undoManager.destroy();
    };
  }, [doc, awareness, language]);

  return <div ref={host} className="h-full" />;
}
