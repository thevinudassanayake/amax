import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type Reply = { ok: boolean; status?: number; headers?: { get(name: string): string | null }; text: () => Promise<string> };
export type Fetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string>; redirect?: "manual" }) => Promise<Reply>;

const MAX_HOPS = 3;
const V4 = /^(\d+)\.(\d+)\.\d+\.\d+$/;

export const resolver = { addresses: async (host: string): Promise<string[]> => (await lookup(host, { all: true })).map((a) => a.address) };

const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

export function publicAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = mapped.exec(ip)?.[1] ?? (isIP(ip) === 4 ? ip : null);
  if (v4) return publicHttps(`https://${v4}/`);
  if (isIP(ip) !== 6 || ip.startsWith("::ffff:")) return false;
  const head = parseInt(ip.split(":")[0] || "0", 16);
  return !(/^[0:]+1?$/.test(ip) || (head & 0xfe00) === 0xfc00 || (head & 0xffc0) === 0xfe80 || (head & 0xff00) === 0xff00);
}

async function resolvesPublic(raw: string): Promise<boolean> {
  const host = new URL(raw).hostname;
  if (isIP(host)) return true;
  const found = await resolver.addresses(host);
  return found.length > 0 && found.every(publicAddress);
}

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

export type Fetched = Reply & { url: string };

export async function guardedFetch(fetcher: Fetcher, url: string, init: { signal: AbortSignal; headers: Record<string, string> }): Promise<Fetched> {
  let at = url;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (!publicHttps(at) || !(await resolvesPublic(at))) throw new Error(`blocked address ${at}`);
    const res = await fetcher(at, { ...init, redirect: "manual" });
    const to = res.status && res.status >= 300 && res.status < 400 ? res.headers?.get("location") : null;
    if (!to) return { ok: res.ok, status: res.status, headers: res.headers, text: () => res.text(), url: at };
    at = new URL(to, at).href;
  }
  throw new Error("too many redirects");
}
