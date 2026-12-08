import { upgradeWebSocket } from "@vercel/functions";
import { connection } from "next/server";
import { ROOM_CODE_PATTERN } from "@/lib/pad-doc";
import { getOrCreateRoom, type Room, RoomLimitError } from "@/server/rooms";

/**
 * A pad's WebSocket on Vercel Functions. Rooms live in this function instance's
 * memory; in `next dev` this path is proxied to src/server/main.ts instead.
 */
export async function GET(request: Request, ctx: RouteContext<"/ws/[code]">) {
  await connection();
  const { code } = await ctx.params;
  if (!ROOM_CODE_PATTERN.test(code)) {
    return new Response("Not found", { status: 404 });
  }

  // Browsers always send Origin on WebSocket handshakes; only accept our own site.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) {
    return new Response("Forbidden", { status: 403 });
  }

  let room: Room;
  try {
    room = getOrCreateRoom(code);
  } catch (error) {
    if (!(error instanceof RoomLimitError)) throw error;
    return new Response(error.message, { status: 503 });
  }

  return upgradeWebSocket((ws) => room.connect(ws), {
    maxPayload: 8 * 1024 * 1024,
  });
}
