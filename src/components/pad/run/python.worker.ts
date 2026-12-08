// Long-lived Python worker: Pyodide (~10 MB, cached by the browser) loads once
// and every run gets a fresh `__main__` namespace.
import { post, type RunRequest, writeOutput } from "./protocol";

const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

/** The slice of the Pyodide API used here. */
type Pyodide = {
  runPython(code: string): unknown;
  globals: { get(name: string): (source: string) => number };
  setStdout(options: { write: (buffer: Uint8Array) => number }): void;
  setStderr(options: { write: (buffer: Uint8Array) => number }): void;
  setStdin(options: { stdin: () => null }): void;
  loadPackagesFromImports(code: string): Promise<unknown>;
};

const RUNNER = `
import linecache, sys, traceback

def __slothpad_run(source):
    # Lets tracebacks show the offending source lines.
    linecache.cache["main.py"] = (len(source), None, source.splitlines(True), "main.py")
    try:
        exec(compile(source, "main.py", "exec"), {"__name__": "__main__"})
        return 0
    except SystemExit as e:
        if e.code is None or isinstance(e.code, int):
            return e.code or 0
        print(e.code, file=sys.stderr)
        return 1
    except BaseException as e:
        # Skip this wrapper's own frame so the traceback starts at main.py.
        traceback.print_exception(type(e), e, e.__traceback__.tb_next)
        return 1
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
`;

const writer = (stream: "stdout" | "stderr") => {
  const decoder = new TextDecoder();
  return {
    write: (buffer: Uint8Array) => {
      writeOutput(stream, decoder.decode(buffer, { stream: true }));
      return buffer.length;
    },
  };
};

async function loadPython(): Promise<Pyodide> {
  const { loadPyodide } = await import(
    /* webpackIgnore: true */ /* turbopackIgnore: true */ `${PYODIDE_URL}pyodide.mjs`
  );
  const pyodide: Pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
  pyodide.setStdout(writer("stdout"));
  pyodide.setStderr(writer("stderr"));
  // No interactive stdin: input() raises EOFError instead of opening a prompt.
  pyodide.setStdin({ stdin: () => null });
  pyodide.runPython(RUNNER);
  return pyodide;
}

let python: Promise<Pyodide> | null = null;

addEventListener("message", async ({ data }: MessageEvent<RunRequest>) => {
  let pyodide: Pyodide;
  try {
    python ??= loadPython();
    pyodide = await python;
  } catch (error) {
    python = null;
    writeOutput("stderr", `Couldn't load Python: ${error}\n`);
    post({ type: "done", code: 1 });
    return;
  }
  try {
    // Fetches numpy, pandas, … on demand when the code imports them.
    await pyodide.loadPackagesFromImports(data.source);
  } catch (error) {
    writeOutput("stderr", `Couldn't load packages: ${error}\n`);
    post({ type: "done", code: 1 });
    return;
  }
  post({ type: "started" });
  post({
    type: "done",
    code: pyodide.globals.get("__slothpad_run")(data.source),
  });
});
