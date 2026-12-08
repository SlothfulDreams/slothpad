import { spawn } from "node:child_process";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  realpathSync,
} from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { LANGUAGE_IDS, LANGUAGES, type LanguageId } from "../lib/languages.ts";

const COMPILE_TIMEOUT_MS = 30_000;
const RUN_TIMEOUT_MS = 10_000;
/** For toolchains that compile and run in a single command. */
const BUILD_AND_RUN_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 64 * 1024;

type Step = { argv: string[]; timeoutMs: number };

const compile = (...argv: string[]): Step => ({
  argv,
  timeoutMs: COMPILE_TIMEOUT_MS,
});
const run = (...argv: string[]): Step => ({ argv, timeoutMs: RUN_TIMEOUT_MS });
const buildAndRun = (...argv: string[]): Step => ({
  argv,
  timeoutMs: BUILD_AND_RUN_TIMEOUT_MS,
});

/**
 * How to run each language. `argv[0]` is a tool looked up on PATH at startup,
 * or `./main` for a binary produced by an earlier step.
 */
const RECIPES: Record<LanguageId, (file: string) => Step[]> = {
  python: (f) => [run("python3", "-u", f)],
  javascript: (f) => [run("node", f)],
  typescript: (f) => [run("bun", "run", f)],
  go: (f) => [buildAndRun("go", "run", f)],
  rust: (f) => [
    compile("rustc", "--edition", "2021", "-o", "main", f),
    run("./main"),
  ],
  java: (f) => [buildAndRun("java", f)],
  c: (f) => [compile("gcc", "-O2", "-o", "main", f, "-lm"), run("./main")],
  cpp: (f) => [
    compile("g++", "-std=c++20", "-O2", "-o", "main", f),
    run("./main"),
  ],
  ruby: (f) => [run("ruby", f)],
  bash: (f) => [run("bash", f)],
  lua: (f) => [run("lua", f)],
  perl: (f) => [run("perl", f)],
  zig: (f) => [buildAndRun("zig", "run", f)],
};

function findOnPath(name: string): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    const candidate = path.join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      return realpathSync(candidate);
    } catch {
      // Not in this PATH entry.
    }
  }
  return undefined;
}

const toolsOf = (language: LanguageId) =>
  RECIPES[language](LANGUAGES[language].file)
    .map((step) => step.argv[0])
    .filter((tool) => !tool.startsWith("./"));

const BWRAP = (() => {
  const bwrap = findOnPath("bwrap");
  if (!bwrap) {
    throw new Error(
      "bubblewrap (`bwrap`) is required to sandbox code execution. Install it and restart.",
    );
  }
  return bwrap;
})();

/** Resolved absolute path of every tool, keyed by name. */
const TOOLS = new Map<string, string>();
for (const tool of new Set(LANGUAGE_IDS.flatMap(toolsOf))) {
  const resolved = findOnPath(tool);
  if (resolved) TOOLS.set(tool, resolved);
}

const AVAILABLE = LANGUAGE_IDS.filter((id) =>
  toolsOf(id).every((tool) => TOOLS.has(tool)),
);
if (AVAILABLE.length === 0) {
  throw new Error("No supported language toolchains found on PATH.");
}

export const availableLanguages = (): LanguageId[] => [...AVAILABLE];

const SANDBOX_ROOT = path.join(tmpdir(), "slothpad");
/** Persistent, writable tool caches (Go build cache, Zig cache, …). */
const CACHE_DIR = path.join(SANDBOX_ROOT, "cache");
const SANDBOX_HOME = path.join(CACHE_DIR, "home");
mkdirSync(SANDBOX_HOME, { recursive: true });

/** Host paths that may hold user data, sockets or credentials. */
const HIDDEN_DIRS = [
  "/home",
  "/root",
  "/run",
  "/tmp",
  "/mnt",
  "/media",
  "/srv",
].filter((dir) => existsSync(dir));

const toolPaths = [...TOOLS.values()];
/** Toolchains installed inside a hidden dir (e.g. fnm's node) get re-exposed read-only. */
const toolRoots = [
  ...new Set(
    toolPaths
      .filter((p) => HIDDEN_DIRS.some((dir) => p.startsWith(`${dir}/`)))
      .map((p) => path.dirname(path.dirname(p))),
  ),
];
const sandboxPath = [
  ...new Set([
    ...toolPaths.map((p) => path.dirname(p)),
    "/usr/local/bin",
    "/usr/bin",
    "/bin",
  ]),
].join(":");

const SANDBOX_ENV: Record<string, string> = {
  PATH: sandboxPath,
  HOME: SANDBOX_HOME,
  LANG: "C.UTF-8",
  TERM: "dumb",
};

const BASE_SANDBOX_ARGS = [
  "--ro-bind",
  "/",
  "/",
  ...HIDDEN_DIRS.flatMap((dir) => ["--tmpfs", dir]),
  ...toolRoots.flatMap((root) => ["--ro-bind", root, root]),
  "--bind",
  CACHE_DIR,
  CACHE_DIR,
  "--dev",
  "/dev",
  "--proc",
  "/proc",
  "--unshare-all",
  "--die-with-parent",
  "--new-session",
  "--clearenv",
  ...Object.entries(SANDBOX_ENV).flatMap(([key, value]) => [
    "--setenv",
    key,
    value,
  ]),
];

export type RunResult = {
  code: number | null;
  durationMs: number;
  timedOut: boolean;
  truncated: boolean;
};

type OutputStream = "stdout" | "stderr";

type ExecuteOptions = {
  signal: AbortSignal;
  onOutput: (stream: OutputStream, text: string) => void;
};

/** Compiles (if needed) and runs `source` inside a throwaway sandbox. */
export async function execute(
  language: LanguageId,
  source: string,
  { signal, onOutput }: ExecuteOptions,
): Promise<RunResult> {
  if (!AVAILABLE.includes(language)) {
    throw new Error(
      `${LANGUAGES[language].label} is not available on this server`,
    );
  }
  const { file } = LANGUAGES[language];
  const work = await mkdtemp(path.join(SANDBOX_ROOT, "run-"));
  const started = performance.now();
  let remaining = MAX_OUTPUT_BYTES;
  let truncated = false;

  // Returns false once the output budget is spent so the step can be killed.
  const emit = (stream: OutputStream, text: string) => {
    const bytes = Buffer.from(text);
    if (bytes.length <= remaining) {
      remaining -= bytes.length;
      onOutput(stream, text);
      return true;
    }
    onOutput(stream, bytes.subarray(0, remaining).toString());
    remaining = 0;
    truncated = true;
    return false;
  };

  try {
    await writeFile(path.join(work, file), source);
    let code: number | null = 0;
    let timedOut = false;
    for (const step of RECIPES[language](file)) {
      ({ code, timedOut } = await runStep(work, step, signal, emit));
      if (code !== 0 || timedOut || truncated || signal.aborted) break;
    }
    return {
      code,
      durationMs: Math.round(performance.now() - started),
      timedOut,
      truncated,
    };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

function runStep(
  work: string,
  { argv, timeoutMs }: Step,
  signal: AbortSignal,
  emit: (stream: OutputStream, text: string) => boolean,
): Promise<{ code: number | null; timedOut: boolean }> {
  const [tool, ...args] = argv;
  const command = tool.startsWith("./") ? tool : (TOOLS.get(tool) as string);
  const child = spawn(
    BWRAP,
    [
      ...BASE_SANDBOX_ARGS,
      "--bind",
      work,
      work,
      "--chdir",
      work,
      command,
      ...args,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  // Killing bwrap tears down the whole sandbox (--die-with-parent + pid namespace).
  const kill = () => child.kill("SIGKILL");
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    kill();
  }, timeoutMs);
  signal.addEventListener("abort", kill, { once: true });

  for (const stream of ["stdout", "stderr"] as const) {
    child[stream].setEncoding("utf8");
    child[stream].on("data", (text: string) => {
      if (!emit(stream, text)) kill();
    });
  }

  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", kill);
      resolve({ code, timedOut });
    });
  });
}
