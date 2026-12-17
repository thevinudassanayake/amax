import { describe, expect, it } from "vitest";
import { vi } from "vitest";
import { publicAddress } from "../server/address";
import { pinnedLookup, resolver } from "../server/pinned-fetch";
import { guardedFetch, publicHttps, type Fetcher } from "../server/fetch-guard";
import { fetchPages, verified } from "../server/market-agent";
import { parseNews, readNews } from "../server/news";
import { itemRefs, itemsOf, type Source } from "../server/research-sources";
import { rssLink } from "../server/rss";

const init = () => ({ signal: AbortSignal.timeout(1000), headers: {} });
const ok = (text: string) => async () => ({ ok: true, text: async () => text });

describe("the fetch guard", () => {
  it.each([
    ["https://news.example.com/feed", true], ["http://news.example.com/feed", false], ["https://localhost/x", false], ["https://127.0.0.1/x", false],
    ["https://10.1.2.3/x", false], ["https://192.168.1.1/x", false], ["https://172.20.0.1/x", false], ["https://169.254.169.254/x", false],
    ["https://[::1]/x", false], ["https://intranet/x", false], ["https://db.internal/x", false], ["https://2130706433/x", false], ["https://8.8.8.8/x", true],
  ])("%s is allowed: %s", (url, allowed) => expect(publicHttps(url)).toBe(allowed));

  it("refuses a redirect to a private host and follows a safe one", async () => {
    const hop = (to: string): Fetcher => async () => ({ ok: false, status: 302, headers: { get: () => to }, text: async () => "" });
    await expect(guardedFetch(hop("http://169.254.169.254/latest"), "https://news.example.com/a", init())).rejects.toThrow(/blocked/);
    await expect(guardedFetch(hop("https://10.0.0.5/"), "https://news.example.com/a", init())).rejects.toThrow(/blocked/);
    await expect(guardedFetch(hop("https://news.example.com/loop"), "https://news.example.com/a", init())).rejects.toThrow(/too many/);
    const seen: string[] = [];
    const safe: Fetcher = async (url) => { seen.push(url); return seen.length === 1 ? { ok: false, status: 301, headers: { get: () => "/b" }, text: async () => "" } : { ok: true, text: async () => "done" }; };
    expect(await (await guardedFetch(safe, "https://news.example.com/a", init())).text()).toBe("done");
    expect(seen).toEqual(["https://news.example.com/a", "https://news.example.com/b"]);
  });
});

describe("one RSS link parser", () => {
  it.each([
    ["a query with &amp;", "<link>https://news.example/a?id=1&amp;src=rss</link>", "https://news.example/a?id=1&src=rss"],
    ["CDATA", "<link><![CDATA[https://news.example/b]]></link>", "https://news.example/b"],
    ["no query", "<link> https://news.example/c </link>", "https://news.example/c"],
  ])("%s", (_n, item, link) => {
    expect(rssLink(item)).toBe(link);
    const body = `<rss><item><title>T</title>${item}<pubDate>Fri, 09 Oct 2026 10:00:00 GMT</pubDate></item></rss>`;
    expect(parseNews({ name: "F" }, body)[0]?.url).toBe(link);
    expect(itemRefs({ name: "F", url: "u", page: "https://p.example", kind: "rss" }, body)[0].link).toBe(link);
  });
});

describe("failed sources are told apart from empty ones", () => {
  const feed = (n: string): Source => ({ name: n, url: `https://${n}.example.com/rss`, page: "https://p.example", kind: "rss", type: "news" });
  it.each([
    ["not ok", async () => ({ ok: false, text: async () => "" })],
    ["timeout", async () => { throw new Error("timed out"); }],
    ["blocked host", ok("x")],
  ] as [string, () => Promise<{ ok: boolean; text: () => Promise<string> }>][])("a feed that fails (%s) is named, an empty feed is not", async (name, bad) => {
    const sources = [feed("empty"), name === "blocked host" ? { ...feed("bad"), url: "https://10.0.0.1/rss" } : feed("bad")];
    const fetcher: Fetcher = (url) => (url.includes("empty") ? ok("<rss></rss>")() : bad());
    expect(await readNews(sources, fetcher)).toEqual({ items: [], failed: ["bad"], dropped: 0 });
  });

  it.each([
    ["a valid empty rss", "<rss><channel></channel></rss>", []], ["a valid atom feed", "<?xml version=\"1.0\"?><feed xmlns=\"http://www.w3.org/2005/Atom\"><entry><title>a</title></entry></feed>", []],
    ["an HTML 200 page", "<html><body>Service unavailable</body></html>", null], ["an empty body", "", null],
  ])("an rss source whose body is %s", async (_n, body, items) => {
    expect(itemsOf({ name: "S", url: "u", page: "p", kind: "rss" }, body)).toEqual(items);
    const read = await readNews([{ name: "F", url: "https://f.example.com/rss", page: "p", kind: "rss", type: "news" }], ok(body));
    expect(read.failed).toEqual(items === null ? ["F"] : []);
  });

  it("600 articles are cut to the newest 500 and the rest are counted", async () => {
    const item = (i: number) => `<item><title>T${i}</title><link>https://n.example.com/${i}</link><pubDate>${new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toUTCString()}</pubDate></item>`;
    const body = `<rss><channel>${Array.from({ length: 600 }, (_, i) => item(i)).join("")}</channel></rss>`;
    const read = await readNews([{ name: "F", url: "https://f.example.com/rss", page: "p", kind: "rss", type: "news" }], ok(body));
    expect([read.items.length, read.dropped, read.items[0].title, read.items[499].title]).toEqual([500, 100, "T599", "T100"]);
  });

  it.each([["json", "<html>nope</html>", null], ["json", "{}", null], ["json", "{\"error\":\"rate limited\"}", null], ["json", "{\"hits\":null}", null], ["json", "{\"hits\":\"x\"}", null], ["json", "null", null], ["json", "[]", null], ["json", "{\"hits\":[]}", []], ["json", "{\"hits\":[{\"title\":\"a\"}]}", ["a "]], ["rss", "<rss></rss>", []]] as const)("%s body %s", (kind, body, items) => {
    expect(itemsOf({ name: "S", url: "u", page: "p", kind }, body)).toEqual(items);
  });
});

describe("links on an approved page", () => {
  it("relative anchors resolve against the page the redirect ended on", async () => {
    const fetcher: Fetcher = async (url) => (url === "https://news.example/list" ? { ok: false, status: 302, headers: { get: () => "https://www.news.example/en/list" }, text: async () => "" } : { ok: true, text: async () => '<a href="story-1">Story</a>' });
    const [page] = await fetchPages([{ name: "N", url: "https://news.example/list" }], fetcher);
    expect(page.links).toEqual(["https://www.news.example/en/story-1"]);
  });

  it("an anchor's address is given to the agent and accepted; one only the agent invented is dropped", async () => {
    const html = `<html><body><a href="/story-1?a=1&amp;b=2">Lumen Labs wins award</a><a href="http://plain.example/x">plain</a><script>var u="https://evil.example/z"</script></body></html>`;
    const [page] = await fetchPages([{ name: "N", url: "https://news.example/list" }], ok(html));
    expect(page.links).toEqual(["https://news.example/story-1?a=1&b=2"]);
    expect(page.text).toContain("Lumen Labs wins award [https://news.example/story-1?a=1&b=2]");
    const found = (url: string) => ({ type: "article", url, title: "t", publishedOn: "2026-10-12", firms: ["Lumen Labs"], writer: "other" });
    expect(verified([found("https://news.example/story-1?a=1&b=2"), found("https://evil.example/z")], [page], ["Lumen Labs"]).map((f) => f.url)).toEqual(["https://news.example/story-1?a=1&b=2"]);
  });
});

describe("the address classifier", () => {
  it.each([
    "0.1.2.3", "10.0.0.1", "100.64.0.1", "100.127.255.255", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.0.0.8", "192.0.2.1", "192.88.99.1", "192.168.1.1",
    "198.18.0.1", "198.19.255.255", "198.51.100.7", "203.0.113.9", "224.0.0.1", "239.255.255.255", "240.0.0.1", "255.255.255.255",
    "::", "::1", "::a9fe:a9fe", "::1.2.3.4", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:8.8.8.8", "64:ff9b::a9fe:a9fe", "64:ff9b::8.8.8.8", "64:ff9b:1::1", "64:ff9b:1:ffff::1",
    "2002:a9fe:a9fe::", "2002:808:808::1", "2001::1", "2001:0:4136:e378:8000:63bf:3fff:fdd2", "fc00::1", "fd12:3456::1", "fe80::1", "febf::1", "ff02::1", "100::1", "2001:db8::1",
  ])("%s is not public", (ip) => expect(publicAddress(ip)).toBe(false));

  it.each(["8.8.8.8", "93.184.216.34", "100.63.255.255", "100.128.0.1", "172.15.0.1", "172.32.0.1", "192.0.1.1", "198.17.0.1", "198.20.0.1", "223.255.255.255", "2606:2800:220:1::1", "2a00:1450:4009:81f::200e", "2001:4860:4860::8888", "2001:db9::1", "100:0:0:1::1", "64:ff9a::1"])("%s is public", (ip) =>
    expect(publicAddress(ip)).toBe(true));

  it.each(["", "not-an-ip", "1.2.3", "1:2:3", "1::2::3", "12345::1"])("%j is refused", (ip) => expect(publicAddress(ip)).toBe(false));
});

describe("the connect-time lookup", () => {
  const ask = (host: string, all = false) => new Promise<{ error: NodeJS.ErrnoException | null; address: unknown; family?: number }>((done) =>
    (pinnedLookup as (h: string, o: { all: boolean }, cb: (e: NodeJS.ErrnoException | null, a: unknown, f?: number) => void) => void)(host, { all }, (error, address, family) => done({ error, address, family })));
  const answer = (...addresses: string[]) => vi.spyOn(resolver, "all").mockResolvedValue(addresses.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })));

  it.each([["loopback", ["127.0.0.1"]], ["metadata", ["169.254.169.254"]], ["IPv6 loopback", ["::1"]], ["IPv4-compatible", ["::a9fe:a9fe"]], ["NAT64", ["64:ff9b::a9fe:a9fe"]], ["6to4", ["2002:a9fe:a9fe::"]],
    ["public mixed with private", ["93.184.216.34", "10.0.0.5"]], ["private listed after a public IPv6", ["2606:2800:220:1::1", "192.168.0.9"]], ["no answer", []]])("a public name answering %s is refused", async (_n, addresses) => {
    answer(...addresses);
    for (const all of [false, true]) {
      const got = await ask("news.example.com", all);
      expect(got.error?.message).toMatch(/blocked/);
    }
  });

  it("hands the socket an address it validated, one or all of them", async () => {
    answer("93.184.216.34", "2606:2800:220:1::1");
    expect(await ask("news.example.com")).toEqual({ error: null, address: "93.184.216.34", family: 4 });
    expect((await ask("news.example.com", true)).address).toEqual([{ address: "93.184.216.34", family: 4 }, { address: "2606:2800:220:1::1", family: 6 }]);
  });

  it("passes a failed resolution on as an error", async () => {
    vi.spyOn(resolver, "all").mockRejectedValue(Object.assign(new Error("not found"), { code: "ENOTFOUND" }));
    expect((await ask("nowhere.example.com")).error?.message).toBe("not found");
  });
});
