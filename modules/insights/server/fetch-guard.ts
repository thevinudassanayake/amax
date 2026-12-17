import { isIP } from "node:net";
import { publicAddress } from "./address";

export type Reply = { ok: boolean; status?: number; headers?: { get(name: string): string | null }; text: () => Promise<string> };
export type Fetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string>; redirect?: "manual" }) => Promise<Reply>;

const MAX_HOPS = 3;

export function publicHttps(raw: string): boolean {
  let url: URL;
  try { url = new URL(raw); } catch { return false; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || host.startsWith("[") || host === "localhost" || /\.(localhost|local|internal|lan)$/.test(host)) return false;
  return isIP(host) ? publicAddress(host) : host.includes(".");
}

export type Fetched = Reply & { url: string };

export async function guardedFetch(fetcher: Fetcher, url: string, init: { signal: AbortSignal; headers: Record<string, string> }): Promise<Fetched> {
  let at = url;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (!publicHttps(at)) throw new Error(`blocked address ${at}`);
    const res = await fetcher(at, { ...init, redirect: "manual" });
    const to = res.status && res.status >= 300 && res.status < 400 ? res.headers?.get("location") : null;
    if (!to) return { ok: res.ok, status: res.status, headers: res.headers, text: () => res.text(), url: at };
    at = new URL(to, at).href;
  }
  throw new Error("too many redirects");
}
