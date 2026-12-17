import { describe, expect, it } from "vitest";
import { answers } from "./dns";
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

describe("the fetch guard resolves every hop", () => {
  const fetcher: Fetcher = async () => ({ ok: true, text: async () => "done" });
  it.each([
    ["loopback", ["127.0.0.1"]], ["private 10.x", ["10.1.2.3"]], ["private 192.168", ["192.168.0.9"]], ["link-local metadata", ["169.254.169.254"]], ["CGNAT", ["100.64.0.1"]], ["multicast", ["224.0.0.1"]],
    ["unspecified", ["0.0.0.0"]], ["IPv6 loopback", ["::1"]], ["IPv6 unspecified", ["::"]], ["IPv6 ULA", ["fd12:3456::1"]], ["IPv6 link-local", ["fe80::1"]], ["IPv6 multicast", ["ff02::1"]],
    ["IPv4-mapped loopback", ["::ffff:127.0.0.1"]], ["IPv4-mapped hex", ["::ffff:7f00:1"]], ["public mixed with private", ["93.184.216.34", "10.0.0.5"]], ["no answer", []],
  ])("a public name resolving to %s is refused", async (_n, addrs) => {
    answers({ "news.example.com": addrs });
    await expect(guardedFetch(fetcher, "https://news.example.com/a", init())).rejects.toThrow(/blocked/);
  });

  it.each([["public v4", ["93.184.216.34"]], ["public v6", ["2606:2800:220:1::1"]], ["both", ["93.184.216.34", "2606:2800:220:1::1"]]])("a name resolving to %s is fetched", async (_n, addrs) => {
    answers({ "news.example.com": addrs });
    expect((await guardedFetch(fetcher, "https://news.example.com/a", init())).url).toBe("https://news.example.com/a");
  });

  it("a redirect to a public-looking name that resolves to the metadata address is refused, and the final URL is returned for a safe one", async () => {
    answers({ "evil.example.com": ["169.254.169.254"] });
    const to = (u: string): Fetcher => async (at) => (at === "https://news.example.com/list" ? { ok: false, status: 302, headers: { get: () => u }, text: async () => "" } : { ok: true, text: async () => "x" });
    await expect(guardedFetch(to("https://evil.example.com/meta"), "https://news.example.com/list", init())).rejects.toThrow(/blocked/);
    expect((await guardedFetch(to("https://www.news.example.com/en/list"), "https://news.example.com/list", init())).url).toBe("https://www.news.example.com/en/list");
    answers({});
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

  it.each([["json", "<html>nope</html>", null], ["json", "{\"hits\":[{\"title\":\"a\"}]}", ["a "]], ["rss", "<rss></rss>", []]] as const)("%s body %s", (kind, body, items) => {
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
