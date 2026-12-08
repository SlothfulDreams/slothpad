// Browser-side client for the standalone pad server (src/server/main.ts).

const serverUrl = process.env.NEXT_PUBLIC_PAD_SERVER_URL;
if (!serverUrl) {
  throw new Error("NEXT_PUBLIC_PAD_SERVER_URL is not set");
}

export const PAD_WS_URL = `${serverUrl.replace(/^http/, "ws")}/ws`;

async function post(path: string, body?: unknown): Promise<Response> {
  const res = await fetch(`${serverUrl}${path}`, {
    method: "POST",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const { error } = (await res.json()) as { error: string };
    throw new Error(error);
  }
  return res;
}

export async function createPad(): Promise<string> {
  const res = await post("/rooms");
  const { code } = (await res.json()) as { code: string };
  return code;
}

export async function runPad(code: string, name: string): Promise<void> {
  await post(`/rooms/${code}/run`, { name });
}
