/** Main thread → worker. */
export type RunRequest = { source: string; typescript: boolean };

/** Worker → main thread. `started` marks the end of setup (e.g. loading Pyodide). */
export type WorkerMessage =
  | { type: "started" }
  | { type: "output"; stream: "stdout" | "stderr"; text: string }
  | { type: "done"; code: number };

export const post = (message: WorkerMessage) => postMessage(message);

export const writeOutput = (stream: "stdout" | "stderr", text: string) =>
  post({ type: "output", stream, text });
