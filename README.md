# slothpad

A throwaway pad for pairing on code. Create a pad, share the 6-character code, then
write, run and sketch together in real time. No accounts and no database: pads live in
memory and disappear 30 minutes after the last person leaves. Runs entirely on Vercel.

- **Live editor**: CodeMirror 6 synced with Yjs, with named cursors and selections and per-user undo
- **Run in the browser**: Python (Pyodide), JavaScript, TypeScript and Lua (wasmoon), in a Web Worker
  on the machine of whoever presses Run (⌘/Ctrl + Enter); the output streams into a terminal everyone shares
- **Whiteboard**: Excalidraw, synced element by element, with live cursors

## How it fits together

Everything deploys as one Next.js app on Vercel:

```
/            landing page; "Create a pad" picks a random code in the browser
/[code]      the pad
/ws/[code]   WebSocket route (Vercel Functions `upgradeWebSocket()`): Yjs sync + presence
Run          Web Worker in the runner's browser, output written into the shared Y.Doc
```

A pad is created the first time someone connects to its code and lives in the memory of the
function instance that holds the socket. It's deleted 30 minutes after the last person leaves.

**Caveats of keeping pads in memory on Vercel:**

- Vercel doesn't guarantee that everyone in a pad reaches the same function instance. If two people
  land on different instances they won't see each other's changes until a reconnect brings them
  together. This is rare for small pads, since Fluid compute packs connections onto warm instances.
- Sockets close when the function hits its max duration (5 min by default), and clients
  reconnect automatically. If a reconnect lands on a fresh instance, the browsers re-upload the
  pad: every instance seeds the starting templates identically, so nothing gets duplicated.

```
src/
  app/ws/[code]/        WebSocket route handler (Vercel)
  app/                  landing page and /[code] pad
  components/home/      create / join form
  components/pad/       workspace, editor, terminal, whiteboard, presence
  components/pad/run/   browser runners: one Web Worker per language
  lib/                  shared by browser and server: languages, Y.Doc schema
  server/rooms.ts       Yjs rooms: sync, presence, idle expiry
  server/main.ts        local pad server used by `bun run dev`
```

## Development

Requires Node 24+ (the local pad server runs TypeScript directly) and Bun.

```bash
bun install
bun run dev     # Next.js on :3000 + local pad server on :4000
```

`upgradeWebSocket()` only works on Vercel, so in development `next dev` proxies `/ws/*` to
`src/server/main.ts` (see `next.config.ts`). It uses the same room code. `vercel dev`
works too.

## Deploying

Import the repo on Vercel with the default settings (Bun is detected from `bun.lock`). No
environment variables are needed. WebSockets require Fluid compute, which is on by default for
new projects.

## Running code

- Programs time out after 10 s (Pyodide's first download doesn't count). The person who
  started a run can stop it, and output is capped at 64 KB.
- Python and Lua runtimes load from public CDNs (jsDelivr for Pyodide, unpkg for wasmoon's wasm);
  Python imports such as `numpy` are fetched on demand.
- No stdin: `input()` raises `EOFError`.
- Code runs in the browser of whoever presses Run, sandboxed in a Web Worker, so it can't reach
  the page, but it can make network requests from that browser. Read code before running
  someone else's.
