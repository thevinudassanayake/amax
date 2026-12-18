import { afterEach, describe, expect, it } from "vitest";
import { safeGet, setEgress } from "../src";

const init = () => ({ headers: {}, signal: new AbortController().signal });
const answer = { status: 200, headers: { location: "/x" }, body: "ok", truncated: false };

afterEach(() => setEgress({}));

describe("safeGet refuses before the wire", () => {
  it.each([
    ["plain http", "http://news.example.com/a", /not a public https/],
    ["URL credentials", "https://user:pw@news.example.com/a", /not a public https/],
    ["an IPv4 literal", "https://10.0.0.5/a", /not a public https/],
    ["the metadata address", "https://169.254.169.254/latest", /not a public https/],
    ["an IPv6 literal", "https://[::1]/a", /not a public https/],
    ["a mapped IPv6 literal", "https://[::ffff:7f00:1]/a", /not a public https/],
    ["a site-local IPv6 literal", "https://[fec0::1]/a", /not a public https/],
    ["an internal name", "https://db.internal/a", /not a public https/],
    ["a single-label name", "https://intranet/a", /not a public https/],
    ["localhost", "https://localhost/a", /not a public https/],
  ])("%s", async (_n, url, why) => {
    let wired = false;
    setEgress({ exchangeGet: async () => ((wired = true), answer) });
    await expect(safeGet(url, init())).rejects.toThrow(why);
    expect(wired).toBe(false);
  });

  it.each([
    ["loopback", [{ address: "127.0.0.1", family: 4 }]],
    ["one private answer among public ones", [{ address: "1.1.1.1", family: 4 }, { address: "10.0.0.5", family: 4 }]],
    ["no answers", []],
  ])("a name resolving to %s is refused at connect", async (_n, found) => {
    setEgress({
      resolve: async () => found,
      exchangeGet: (url, _i, lookup) => new Promise((ok, fail) => lookup(url.hostname, {}, (e) => (e ? fail(e) : ok(answer)))),
    });
    await expect(safeGet("https://news.example.com/a", init())).rejects.toThrow(/private address/);
  });

  it("hands the wire the url, the cap and a checked lookup, and returns the url with the answer", async () => {
    const seen: number[] = [];
    setEgress({
      resolve: async () => [{ address: "93.184.216.34", family: 4 }],
      exchangeGet: (url, _i, lookup, max) => new Promise((ok, fail) => lookup(url.hostname, {}, (e, a) => (e ? fail(e) : (seen.push(max), ok({ ...answer, body: String(a) }))))),
    });
    expect(await safeGet("https://news.example.com/a", init())).toEqual({ ...answer, body: "93.184.216.34", url: "https://news.example.com/a" });
    await safeGet("https://news.example.com/a", init(), 10);
    expect(seen).toEqual([1024 * 1024, 10]);
  });
});
