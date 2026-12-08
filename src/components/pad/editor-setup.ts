import { cpp } from "@codemirror/lang-cpp";
import { go } from "@codemirror/lang-go";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import {
  HighlightStyle,
  indentUnit,
  StreamLanguage,
  syntaxHighlighting,
} from "@codemirror/language";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { LanguageId } from "@/lib/languages";

const FOUR = "    ";
const TWO = "  ";

/** Syntax mode and indentation per language. Zig has no CodeMirror mode. */
export function languageSupport(language: LanguageId): Extension {
  switch (language) {
    case "python":
      return [python(), indentUnit.of(FOUR)];
    case "javascript":
      return [javascript(), indentUnit.of(TWO)];
    case "typescript":
      return [javascript({ typescript: true }), indentUnit.of(TWO)];
    case "go":
      return [go(), indentUnit.of("\t")];
    case "rust":
      return [rust(), indentUnit.of(FOUR)];
    case "java":
      return [java(), indentUnit.of(FOUR)];
    case "c":
    case "cpp":
      return [cpp(), indentUnit.of(FOUR)];
    case "ruby":
      return [StreamLanguage.define(ruby), indentUnit.of(TWO)];
    case "bash":
      return [StreamLanguage.define(shell), indentUnit.of(TWO)];
    case "lua":
      return [StreamLanguage.define(lua), indentUnit.of(TWO)];
    case "perl":
      return [StreamLanguage.define(perl), indentUnit.of(FOUR)];
    case "zig":
      return [indentUnit.of(FOUR)];
  }
}

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword], color: "#3d5a80" },
  {
    tag: [t.definitionKeyword, t.modifier, t.operatorKeyword],
    color: "#3d5a80",
  },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName)],
    color: "#2f7a8f",
  },
  { tag: [t.typeName, t.className, t.namespace], color: "#6b5b95" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#4f7d5f" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#a0643c" },
  {
    tag: [t.comment, t.lineComment, t.blockComment],
    color: "#92a4ac",
    fontStyle: "italic",
  },
  { tag: [t.propertyName, t.attributeName], color: "#3e5568" },
  { tag: [t.meta, t.processingInstruction], color: "#8a6d3b" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "#586879" },
  { tag: t.invalid, color: "#c8664a" },
]);

const theme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "14px",
    backgroundColor: "#f9fbfd",
    color: "#24303b",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
    lineHeight: "1.65",
  },
  ".cm-content": { padding: "14px 0", caretColor: "#24303b" },
  ".cm-gutters": {
    backgroundColor: "#f9fbfd",
    color: "#b4c0ca",
    border: "none",
    paddingLeft: "8px",
  },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#586879" },
  ".cm-activeLine": { backgroundColor: "#eef2f680" },
  ".cm-cursor": { borderLeftColor: "#24303b", borderLeftWidth: "2px" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection":
    { backgroundColor: "#c6d1db99" },
  ".cm-matchingBracket": {
    backgroundColor: "#c6d1db80",
    outline: "1px solid #92a4ac",
  },
  ".cm-foldPlaceholder": {
    backgroundColor: "#eef2f6",
    border: "1px solid #dbe2e9",
    color: "#586879",
  },
  ".cm-tooltip": {
    border: "1px solid #dbe2e9",
    backgroundColor: "#ffffff",
    borderRadius: "6px",
  },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
    backgroundColor: "#586879",
    color: "#f9fbfd",
  },
  ".cm-ySelectionInfo": {
    fontFamily: "var(--font-geist-sans), sans-serif",
    fontSize: "11px",
    fontWeight: "500",
    padding: "1px 5px",
    borderRadius: "3px 3px 3px 0",
    opacity: "1",
    top: "-1.35em",
  },
});

export const padEditorTheme: Extension = [theme, syntaxHighlighting(highlight)];
