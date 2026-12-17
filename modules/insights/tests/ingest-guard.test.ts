import { describe, expect, it } from "vitest";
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
    expect(await readNews(sources, fetcher)).toEqual({ items: [], failed: ["bad"] });
  });

  it.each([["json", "<html>nope</html>", null], ["json", "{\"hits\":[{\"title\":\"a\"}]}", ["a "]], ["rss", "<rss></rss>", []]] as const)("%s body %s", (kind, body, items) => {
    expect(itemsOf({ name: "S", url: "u", page: "p", kind }, body)).toEqual(items);
  });
});

describe("links on an approved page", () => {
  it("an anchor's address is given to the agent and accepted; one only the agent invented is dropped", async () => {
    const html = `<html><body><a href="/story-1?a=1&amp;b=2">Lumen Labs wins award</a><a href="http://plain.example/x">plain</a><script>var u="https://evil.example/z"</script></body></html>`;
    const [page] = await fetchPages([{ name: "N", url: "https://news.example/list" }], ok(html));
    expect(page.links).toEqual(["https://news.example/story-1?a=1&b=2"]);
    expect(page.text).toContain("Lumen Labs wins award [https://news.example/story-1?a=1&b=2]");
    const found = (url: string) => ({ type: "article", url, title: "t", publishedOn: "2026-10-12", firms: ["Lumen Labs"], writer: "other" });
    expect(verified([found("https://news.example/story-1?a=1&b=2"), found("https://evil.example/z")], [page], ["Lumen Labs"]).map((f) => f.url)).toEqual(["https://news.example/story-1?a=1&b=2"]);
  });
});
