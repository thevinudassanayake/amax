export type Reply = { ok: boolean; status?: number; headers?: { get(name: string): string | null }; text: () => Promise<string> };
export type Fetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string>; redirect?: "manual" }) => Promise<Reply>;

const MAX_HOPS = 3;
const V4 = /^(\d+)\.(\d+)\.\d+\.\d+$/;

export function publicHttps(raw: string): boolean {
  let url: URL;
  try { url = new URL(raw); } catch { return false; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || host.startsWith("[") || host === "localhost" || /\.(localhost|local|internal|lan)$/.test(host)) return false;
  const v4 = V4.exec(host);
  if (!v4) return host.includes(".");
  const [a, b] = [Number(v4[1]), Number(v4[2])];
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127));
}

export async function guardedFetch(fetcher: Fetcher, url: string, init: { signal: AbortSignal; headers: Record<string, string> }): Promise<Reply> {
  let at = url;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (!publicHttps(at)) throw new Error(`blocked address ${at}`);
    const res = await fetcher(at, { ...init, redirect: "manual" });
    const to = res.status && res.status >= 300 && res.status < 400 ? res.headers?.get("location") : null;
    if (!to) return res;
    at = new URL(to, at).href;
  }
  throw new Error("too many redirects");
}
