// Runs one Lua program in wasmoon (Lua 5.4 compiled to WebAssembly).
import { LuaFactory } from "wasmoon";
import { post, type RunRequest, writeOutput } from "./protocol";

// print and io.write go through __write so output reaches the pad terminal.
const PRELUDE = `
local write = __write
__write = nil
local function join(sep, ...)
  local parts = {}
  for i = 1, select("#", ...) do parts[i] = tostring((select(i, ...))) end
  return table.concat(parts, sep)
end
print = function(...) write("stdout", join("\\t", ...) .. "\\n") end
io.write = function(...) write("stdout", join("", ...)) end
`;

// In browsers wasmoon fetches the glue.wasm matching its own version from unpkg.
const factory = new LuaFactory();

addEventListener("message", async ({ data }: MessageEvent<RunRequest>) => {
  const lua = await factory.createEngine();
  try {
    lua.global.set("__write", writeOutput);
    await lua.doString(PRELUDE);
    post({ type: "started" });
    await lua.doString(data.source);
    post({ type: "done", code: 0 });
  } catch (error) {
    writeOutput(
      "stderr",
      `${error instanceof Error ? error.message : error}\n`,
    );
    post({ type: "done", code: 1 });
  } finally {
    lua.global.close();
  }
});
