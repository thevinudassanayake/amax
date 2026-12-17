import { lookup as resolve } from "node:dns/promises";
import { request } from "node:https";
import type { LookupFunction } from "node:net";
import { publicAddress } from "./address";
import type { Fetcher } from "./fetch-guard";

type Found = { address: string; family: number };
export const resolver = { all: async (host: string): Promise<Found[]> => (await resolve(host, { all: true })).map((a) => ({ address: a.address, family: a.family })) };

/** A connect-time lookup: it resolves the name, refuses unless every answer is a public address, and hands the socket an address it has checked, so nothing resolves a second time. */
export const pinnedLookup: LookupFunction = (host, options, done) => {
  resolver.all(host).then((found) => {
    if (!found.length || !found.every((f) => publicAddress(f.address))) return done(Object.assign(new Error(`blocked address ${host}`), { code: "EBLOCKED" }), "", 0);
    if (options.all) return (done as unknown as (e: null, all: Found[]) => void)(null, found);
    const [first] = found;
    done(null, first.address, first.family);
  }, (e: NodeJS.ErrnoException) => done(e, "", 0));
};

/** The production fetcher: https only, every connection made to the address pinnedLookup validated. Redirects are left to the caller. */
export const pinnedFetch: Fetcher = (url, init) =>
  new Promise((done, fail) => {
    const req = request(url, { lookup: pinnedLookup, headers: init.headers, signal: init.signal }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("error", fail);
      res.on("end", () => {
        const status = res.statusCode ?? 0, body = Buffer.concat(chunks).toString("utf8");
        done({ ok: status >= 200 && status < 300, status, headers: { get: (name) => [res.headers[name.toLowerCase()]].flat()[0] ?? null }, text: async () => body });
      });
    });
    req.on("error", fail);
    req.end();
  });
