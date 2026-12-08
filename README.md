# slothpad

A throwaway pad for pairing on code. Create a pad, share the 6-character code, then
write, run and sketch together in real time. No accounts and no database: pads live in
memory and disappear 30 minutes after the last person leaves.

- **Live editor**: CodeMirror 6 synced with Yjs, with named cursors and selections and per-user undo
- **Run in the browser**: Python (Pyodide), JavaScript, TypeScript and Lua (wasmoon), in a Web Worker
  on the machine of whoever presses Run (⌘/Ctrl + Enter); the output streams into a terminal everyone shares
- **Whiteboard**: Excalidraw, synced element by element, with live cursors

## How it fits together

```
Next.js app (Vercel or anywhere)               pad server (one long-running Node process)
  /          create / join  ──POST /rooms─────▶  rooms in memory (Y.Doc + presence)
  /[code]    the pad        ──wss /ws/:code───▶  Yjs sync + awareness
             Run → Web Worker in the runner's browser, output written into the Y.Doc
```

The pad server only relays and holds pad state, and never executes code. It's a separate
process because a pad's state lives in its memory, so every participant has to reach the same
instance, which serverless functions can't guarantee.

```
src/
  app/                  Next.js routes (landing page, /[code] pad)
  components/home/      create / join form
  components/pad/       workspace, editor, terminal, whiteboard, presence
  components/pad/run/   browser runners: one Web Worker per language
  lib/                  shared by browser and server: languages, Y.Doc schema, server client
  server/               pad server: main.ts (http + ws), rooms.ts (Yjs rooms)
```

## Development

Requires Node 24+ (the pad server runs TypeScript directly) and Bun.

```bash
bun install
bun run dev     # Next.js on :3000 + pad server on :4000
```

## Configuration

| Where | Variable | Example |
| --- | --- | --- |
| Next.js (build time) | `NEXT_PUBLIC_PAD_SERVER_URL` | `https://pad.example.com` |
| pad server | `PORT` | `4000` |
| pad server | `CLIENT_ORIGIN` | `https://slothpad.vercel.app` |

`.env.development` sets the Next.js value for local dev. The pad server only accepts HTTP and
WebSocket requests from `CLIENT_ORIGIN`.

## Deploying

- **Frontend**: deploy the Next.js app as usual, e.g. on Vercel, with `NEXT_PUBLIC_PAD_SERVER_URL` set.
- **Pad server**: one always-on instance anywhere that runs Node and allows WebSockets
  (Fly.io, Railway, Render, a VPS), behind TLS: `PORT=4000 CLIENT_ORIGIN=… bun run start:pad`.
  Run exactly one instance, since rooms are in memory.

## Running code

- Programs time out after 10 s (Pyodide's first download doesn't count). The person who
  started a run can stop it, and output is capped at 64 KB.
- Python and Lua runtimes load from public CDNs (jsDelivr for Pyodide, unpkg for wasmoon's wasm);
  Python imports such as `numpy` are fetched on demand.
- No stdin: `input()` raises `EOFError`.
- Code runs in the browser of whoever presses Run, sandboxed in a Web Worker, so it can't reach
  the page, but it can make network requests from that browser. Read code before running
  someone else's.
