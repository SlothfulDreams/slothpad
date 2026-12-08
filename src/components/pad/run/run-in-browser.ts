import type { LanguageId } from "@/lib/languages";
import type { WorkerMessage } from "./protocol";

/** Measured from the moment the program starts, so loading Pyodide doesn't count. */
const RUN_TIMEOUT_MS = 10_000;

export type RunOutcome = {
  code: number | null;
  durationMs: number;
  timedOut: boolean;
  stopped: boolean;
};

export type RunHandle = { done: Promise<RunOutcome>; stop: () => void };

/** Returns false to cut the program off (e.g. the output cap was hit). */
export type OutputSink = (stream: "stdout" | "stderr", text: string) => boolean;

// Python keeps its worker between runs, since loading Pyodide is the slow part.
let pythonWorker: Worker | null = null;

// `new Worker(new URL(...))` must stay literal so the bundler can find the files.
function workerFor(language: LanguageId): Worker {
  switch (language) {
    case "python":
      pythonWorker ??= new Worker(
        new URL("./python.worker.ts", import.meta.url),
        { type: "module" },
      );
      return pythonWorker;
    case "javascript":
    case "typescript":
      return new Worker(new URL("./js.worker.ts", import.meta.url), {
        type: "module",
      });
    case "lua":
      return new Worker(new URL("./lua.worker.ts", import.meta.url), {
        type: "module",
      });
  }
}

/** Runs `source` in a Web Worker on this machine. */
export function runInBrowser(
  language: LanguageId,
  source: string,
  onOutput: OutputSink,
): RunHandle {
  const worker = workerFor(language);
  let startedAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finish: (outcome: Omit<RunOutcome, "durationMs">) => void = () => {};

  const done = new Promise<RunOutcome>((resolve) => {
    let settled = false;

    const onMessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "started") {
        startedAt = performance.now();
        timer = setTimeout(
          () => finish({ code: null, timedOut: true, stopped: false }),
          RUN_TIMEOUT_MS,
        );
      } else if (data.type === "output") {
        if (!onOutput(data.stream, data.text)) {
          finish({ code: null, timedOut: false, stopped: false });
        }
      } else {
        finish({ code: data.code, timedOut: false, stopped: false });
      }
    };

    const onError = (event: ErrorEvent) => {
      onOutput("stderr", `${event.message}\n`);
      finish({ code: null, timedOut: false, stopped: false });
    };

    finish = (outcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
      // Only a Python worker that exited on its own is safe to reuse.
      if (worker !== pythonWorker || outcome.code === null) {
        worker.terminate();
        if (worker === pythonWorker) pythonWorker = null;
      }
      resolve({
        ...outcome,
        durationMs:
          startedAt === null ? 0 : Math.round(performance.now() - startedAt),
      });
    };

    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
  });

  worker.postMessage({ source, typescript: language === "typescript" });
  return {
    done,
    stop: () => finish({ code: null, timedOut: false, stopped: true }),
  };
}
