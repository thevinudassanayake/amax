import { afterEach, describe, expect, it } from "vitest";
import { setEgress } from "@amax/api";
import { guardedFetch, publicFetch, type Fetcher } from "../server/fetch-guard";
import { fetchPages, verified } from "../server/market-agent";
import { parseNews, readNews } from "../server/news";
import { itemRefs, itemsOf, type Source } from "../server/research-sources";
import { rssLink } from "../server/rss";

const init = () => ({ signal: AbortSignal.timeout(1000), headers: {} });
const ok = (text: string) => async () => ({ ok: true, text: async () => text });
const wire = (answer: (url: string) => { status: number; headers?: Record<string, string>; body?: string; truncated?: boolean }, seen: string[] = []) =>
  setEgress({ resolve: async () => [{ address: "93.184.216.34", family: 4 }], exchangeGet: async (url) => { seen.push(url.href); const a = answer(url.href); return { headers: {}, body: "", truncated: false, ...a }; } });
const redirect = (to: string) => ({ status: 302, headers: { location: to } });

afterEach(() => setEgress({}));

describe("redirects are followed by hand, every hop through the egress guard", () => {
  it.each([
    ["a private IPv4 literal", "https://10.0.0.5/"], ["the metadata address over http", "http://169.254.169.254/latest"], ["a site-local IPv6 literal", "https://[fec0::1]/"],
    ["an internal name", "https://db.internal/x"], ["a name that carries credentials", "https://user:pw@news.example.com/x"],
  ])("a redirect to %s is refused", async (_n, to) => {
    const seen: string[] = [];
    wire(() => redirect(to), seen);
    await expect(guardedFetch(publicFetch, "https://news.example.com/a", init())).rejects.toThrow(/not a public https/);
    expect(seen).toEqual(["https://news.example.com/a"]);
  });

  it("a redirect to a name that resolves to a private address is refused at connect", async () => {
    setEgress({
      resolve: async (host) => [{ address: host === "news.example.com" ? "93.184.216.34" : "10.0.0.5", family: 4 }],
      exchangeGet: (url, _i, lookup) => new Promise((done, fail) => lookup(url.hostname, {}, (e) => (e ? fail(e) : done(url.hostname === "news.example.com" ? { status: 302, headers: { location: "https://evil.example.com/x" }, body: "", truncated: false } : { status: 200, headers: {}, body: "x", truncated: false })))),
    });
    await expect(guardedFetch(publicFetch, "https://news.example.com/a", init())).rejects.toThrow(/private address/);
  });

  it("stops after three redirects", async () => {
    const seen: string[] = [];
    wire(() => redirect("https://news.example.com/loop"), seen);
    await expect(guardedFetch(publicFetch, "https://news.example.com/a", init())).rejects.toThrow(/too many/);
    expect(seen).toHaveLength(4);
  });

  it("follows a safe relative redirect and returns the url it ended on", async () => {
    const seen: string[] = [];
    wire((url) => (url.endsWith("/a") ? redirect("/b") : { status: 200, body: "done" }), seen);
    const got = await guardedFetch(publicFetch, "https://news.example.com/a", init());
    expect([await got.text(), got.url, got.ok]).toEqual(["done", "https://news.example.com/b", true]);
    expect(seen).toEqual(["https://news.example.com/a", "https://news.example.com/b"]);
  });

  it("a body cut at the cap is not ok: the feed is named failed and the page is dropped", async () => {
    wire(() => ({ status: 200, body: "<rss><channel></channel></rss>", truncated: true }));
    expect((await publicFetch("https://news.example.com/a", init())).ok).toBe(false);
    const feed: Source = { name: "cut", url: "https://cut.example.com/rss", page: "p", kind: "rss", type: "news" };
    expect(await readNews([feed], publicFetch)).toEqual({ items: [], failed: ["cut"], dropped: 0 });
    expect(await fetchPages([{ name: "N", url: "https://news.example/list" }], publicFetch)).toEqual([]);
  });

  it.each([[200, true], [404, false], [500, false]])("status %i reads as ok=%s", async (status, good) => {
    wire(() => ({ status, body: "b" }));
    expect((await publicFetch("https://news.example.com/a", init())).ok).toBe(good);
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
  ] as [string, () => Promise<{ ok: boolean; text: () => Promise<string> }>][])("a feed that fails (%s) is named, an empty feed is not", async (_name, bad) => {
    const fetcher: Fetcher = (url) => (url.includes("empty") ? ok("<rss></rss>")() : bad());
    expect(await readNews([feed("empty"), feed("bad")], fetcher)).toEqual({ items: [], failed: ["bad"], dropped: 0 });
  });

  it("a feed the egress guard refuses is named like any failed source", async () => {
    const sources = [feed("empty"), { ...feed("bad"), url: "https://10.0.0.1/rss" }, { ...feed("hop"), url: "https://hop.example.com/rss" }];
    wire((url) => (url.includes("hop") ? redirect("https://10.0.0.5/") : { status: 200, body: "<rss></rss>" }));
    expect(await readNews(sources, publicFetch)).toEqual({ items: [], failed: ["bad", "hop"], dropped: 0 });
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
    wire((url) => (url === "https://news.example/list" ? redirect("https://www.news.example/en/list") : { status: 200, body: '<a href="story-1">Story</a>' }));
    const [page] = await fetchPages([{ name: "N", url: "https://news.example/list" }], publicFetch);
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
