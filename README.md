# slothpad

A throwaway pad for pairing on code. Create a pad, share the 6-character code, then
write, run and sketch together in real time. No accounts and no database: pads live in
memory and disappear 30 minutes after the last person leaves.

- **Live editor**: CodeMirror 6 synced with Yjs, with named cursors and selections and per-user undo
- **13 languages**: Python, JavaScript, TypeScript, Go, Rust, Java, C, C++, Ruby, Bash, Lua, Perl, Zig
- **Shared output**: Run (or ⌘/Ctrl + Enter) compiles and runs in a sandbox; everyone sees the same output stream
- **Whiteboard**: Excalidraw, synced element by element, with live cursors

## How it fits together

```
Next.js app (Vercel or anywhere)          pad server (one long-running Node process)
  /            create / join  ──POST /rooms──────▶  rooms in memory (Y.Doc + presence)
  /[code]      the pad        ──wss /ws/:code────▶  Yjs sync + awareness
                              ──POST /rooms/:code/run─▶  bubblewrap sandbox → output into Y.Doc
```

The pad server is a separate process. A pad's state lives in that process's memory, so every
participant has to reach the same instance, which serverless functions can't guarantee.

```
src/
  app/                  Next.js routes (landing page, /[code] pad)
  components/home/      create / join form
  components/pad/       workspace, editor, terminal, whiteboard, presence
  lib/                  shared by browser and server: languages, Y.Doc schema, server client
  server/               pad server: main.ts (http + ws), rooms.ts (Yjs rooms), runner.ts (sandbox)
```

## Development

Requires Linux with [bubblewrap](https://github.com/containers/bubblewrap) (`bwrap`), Node 24+
and Bun. Languages are enabled when their toolchain is on `PATH` at startup (the server logs
the list).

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
- **Pad server**: one instance on a Linux host (VPS, Fly.io machine, …) with `bwrap` and the
  toolchains you want, behind TLS: `PORT=4000 CLIENT_ORIGIN=… bun run start:pad`.
  Run exactly one instance, since rooms are in memory.

## Sandboxing

Each run gets a fresh temp directory inside a bubblewrap sandbox:

- read-only root filesystem; `/home`, `/root`, `/run`, `/tmp`, `/mnt`, `/media` and `/srv` are
  replaced with empty tmpfs, so user files, SSH keys and sockets (Docker, ssh-agent) are hidden
- no network, plus separate pid/ipc/uts namespaces; the process is killed with the sandbox
- 30 s compile / 10 s run limit (30 s for `go run`, `zig run`, `java`), 64 KB output cap

There are no CPU or memory cgroup limits, so a single user can still hog the host for the length
of a run. Only share pads with people you'd let run code on that machine.
