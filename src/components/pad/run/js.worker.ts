// Runs one JavaScript/TypeScript program, then gets terminated by the main thread.
import { transform } from "sucrase";
import { formatValue } from "./format";
import { post, type RunRequest, writeOutput } from "./protocol";

const log =
  (stream: "stdout" | "stderr") =>
  (...args: unknown[]) =>
    writeOutput(stream, `${args.map((arg) => formatValue(arg)).join(" ")}\n`);

console.log = log("stdout");
console.info = log("stdout");
console.debug = log("stdout");
console.warn = log("stderr");
console.error = log("stderr");

let exitCode = 0;
let mainFinished = false;
let reportedDone = false;

const fail = (error: unknown) => {
  exitCode = 1;
  log("stderr")(
    error instanceof Error ? (error.stack ?? String(error)) : error,
  );
};

// Like Node, the program is done once its main body and every pending timer
// have finished. Timers are tracked so a setTimeout callback still gets to print.
type TimerId = ReturnType<typeof setTimeout>;
const pendingTimers = new Set<TimerId>();

const finishIfIdle = () => {
  if (!mainFinished || pendingTimers.size > 0 || reportedDone) return;
  reportedDone = true;
  post({ type: "done", code: exitCode });
};

const nativeSetTimeout = setTimeout;
const nativeSetInterval = setInterval;
const nativeClearTimeout = clearTimeout;
const nativeClearInterval = clearInterval;

const guarded = (callback: unknown, args: unknown[]) => (): void => {
  try {
    if (typeof callback === "function") callback(...args);
  } catch (error) {
    fail(error);
  }
};

globalThis.setTimeout = ((
  callback: unknown,
  ms?: number,
  ...args: unknown[]
) => {
  const id = nativeSetTimeout(() => {
    pendingTimers.delete(id);
    guarded(callback, args)();
    finishIfIdle();
  }, ms);
  pendingTimers.add(id);
  return id;
}) as typeof setTimeout;

globalThis.setInterval = ((
  callback: unknown,
  ms?: number,
  ...args: unknown[]
) => {
  const id = nativeSetInterval(guarded(callback, args), ms);
  pendingTimers.add(id);
  return id;
}) as typeof setInterval;

globalThis.clearTimeout = ((id: TimerId) => {
  pendingTimers.delete(id);
  nativeClearTimeout(id);
  finishIfIdle();
}) as typeof clearTimeout;

globalThis.clearInterval = ((id: TimerId) => {
  pendingTimers.delete(id);
  nativeClearInterval(id);
  finishIfIdle();
}) as typeof clearInterval;

addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
  event.preventDefault();
  fail(event.reason);
});

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  body: string,
) => () => Promise<void>;

addEventListener("message", async ({ data }: MessageEvent<RunRequest>) => {
  try {
    const source = data.typescript
      ? transform(data.source, {
          transforms: ["typescript"],
          disableESTransforms: true,
        }).code
      : data.source;
    post({ type: "started" });
    // An async function body allows top-level await.
    await new AsyncFunction(source)();
  } catch (error) {
    fail(error);
  }
  mainFinished = true;
  finishIfIdle();
});
