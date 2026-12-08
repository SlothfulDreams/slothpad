// Browser-side client for the standalone pad server (src/server/main.ts).

const serverUrl = process.env.NEXT_PUBLIC_PAD_SERVER_URL;
if (!serverUrl) {
  throw new Error("NEXT_PUBLIC_PAD_SERVER_URL is not set");
}

export const PAD_WS_URL = `${serverUrl.replace(/^http/, "ws")}/ws`;

export async function createPad(): Promise<string> {
  const res = await fetch(`${serverUrl}/rooms`, { method: "POST" });
  const body = (await res.json()) as { code: string } | { error: string };
  if ("error" in body) throw new Error(body.error);
  return body.code;
}
