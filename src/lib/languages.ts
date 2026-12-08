// Shared by the browser bundle and the Node server (run with type stripping),
// so this file must stay dependency-free and use erasable TypeScript only.

/** Languages that can run in the browser (see components/pad/run). */
export const LANGUAGE_IDS = [
  "python",
  "javascript",
  "typescript",
  "lua",
] as const;

export type LanguageId = (typeof LANGUAGE_IDS)[number];

export type Language = {
  id: LanguageId;
  label: string;
  /** File name shown on the editor tab. */
  file: string;
  template: string;
};

export const LANGUAGES: Record<LanguageId, Language> = {
  python: {
    id: "python",
    label: "Python 3",
    file: "main.py",
    template: `def greet(name: str) -> str:
    return f"Hello, {name}!"


print(greet("slothpad"))
`,
  },
  javascript: {
    id: "javascript",
    label: "JavaScript",
    file: "main.js",
    template: `function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet("slothpad"));
`,
  },
  typescript: {
    id: "typescript",
    label: "TypeScript",
    file: "main.ts",
    template: `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("slothpad"));
`,
  },
  lua: {
    id: "lua",
    label: "Lua",
    file: "main.lua",
    template: `local function greet(name)
  return "Hello, " .. name .. "!"
end

print(greet("slothpad"))
`,
  },
};

export function isLanguageId(value: unknown): value is LanguageId {
  return (
    typeof value === "string" &&
    (LANGUAGE_IDS as readonly string[]).includes(value)
  );
}
