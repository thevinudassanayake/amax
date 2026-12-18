import { safeGet } from "@amax/api";

export type Reply = { ok: boolean; status?: number; headers?: { get(name: string): string | null }; text: () => Promise<string> };
export type Fetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string>; redirect?: "manual" }) => Promise<Reply>;
export type Fetched = Reply & { url: string };

const MAX_HOPS = 3;

export const publicFetch: Fetcher = async (url, init) => {
  const got = await safeGet(url, { headers: init.headers, signal: init.signal });
  return { ok: got.status >= 200 && got.status < 300 && !got.truncated, status: got.status, headers: { get: (name) => got.headers[name.toLowerCase()] ?? null }, text: async () => got.body };
};

export async function guardedFetch(fetcher: Fetcher, url: string, init: { signal: AbortSignal; headers: Record<string, string> }): Promise<Fetched> {
  let at = url;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const res = await fetcher(at, { ...init, redirect: "manual" });
    const to = res.status && res.status >= 300 && res.status < 400 ? res.headers?.get("location") : null;
    if (!to) return { ok: res.ok, status: res.status, headers: res.headers, text: () => res.text(), url: at };
    at = new URL(to, at).href;
  }
  throw new Error("too many redirects");
}
