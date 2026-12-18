import { isFeed, rssLink } from "./rss";

/** Where a public item comes from: a job post or a news article. A source without a type is read as jobs. */
export type ItemType = "job" | "news";
export type Source = { name: string; url: string; page: string; kind: "json" | "rss"; type?: ItemType };

export const SOURCES: Source[] = [
  { name: "Hacker News jobs", url: "https://hn.algolia.com/api/v1/search_by_date?tags=job&hitsPerPage=100", page: "https://news.ycombinator.com/jobs", kind: "json", type: "job" },
  { name: "We Work Remotely, programming jobs", url: "https://weworkremotely.com/categories/remote-programming-jobs.rss", page: "https://weworkremotely.com/categories/remote-programming-jobs", kind: "rss", type: "job" },
  { name: "TechCrunch", url: "https://feeds.feedburner.com/TechCrunch/", page: "https://techcrunch.com", kind: "rss", type: "news" },
];

export const TERMS: Record<string, string[]> = {
  ".NET": [".net", "asp.net", "c#", "dotnet"], React: ["react", "next.js"], QA: ["qa engineer", "test automation", "quality assurance"],
  Data: ["data engineer", "data analyst", "data scientist", "analytics"], Mobile: ["ios", "android", "flutter", "react native", "mobile developer"],
  Delivery: ["project manager", "scrum master", "delivery manager"],
};

const escaped = (term: string) => term.replace(/\W/g, (c) => `\\${c}`);

/** Which of the items name the skill (as whole words), by position. Code finds the candidates; nothing else does. */
export function matching(items: string[], skill: string, words: Record<string, string[]> = TERMS): number[] {
  const terms = words[skill] ?? [skill.toLowerCase()];
  const found = new RegExp(`(^|[^a-z0-9])(${terms.map(escaped).join("|")})($|[^a-z0-9])`, "i");
  return items.flatMap((item, i) => (found.test(item) ? [i] : []));
}

export function mentions(items: string[], skill: string, words: Record<string, string[]> = TERMS) {
  return matching(items, skill, words).length;
}

/** One item as the page can show it: what it is called and where to read it. */
export type Item = { title: string; link: string };

const plain = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const httpsOr = (link: string | undefined, page: string) => (link && /^https:\/\/\S+$/.test(link.trim()) ? link.trim() : page);

/** The hits of a json body, or null when the body is not an object with a hits array. */
function hitsOf<T>(body: string): T[] | null {
  try {
    const parsed: unknown = JSON.parse(body);
    const hits = (parsed as { hits?: unknown } | null)?.hits;
    return Array.isArray(hits) ? (hits as T[]) : null;
  } catch {
    return null;
  }
}

/** The same items as itemsOf, in the same order, each with its title and link (the source page when the item has none). */
export function itemRefs(source: Source, body: string): Item[] {
  if (source.kind === "rss") {
    return body.split(/<item[\s>]/i).slice(1).map((item) => ({
      title: plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(item)?.[1] ?? "").slice(0, 200) || source.name,
      link: httpsOr(rssLink(item), source.page),
    }));
  }
  return (hitsOf<{ title?: string; url?: string; objectID?: string }>(body) ?? []).map((h) => ({
    title: String(h.title ?? source.name).slice(0, 200),
    link: httpsOr(h.url ?? (h.objectID ? `https://news.ycombinator.com/item?id=${h.objectID}` : undefined), source.page),
  }));
}

/** The text of each item, or null when the body is not what the source kind promises. */
export function itemsOf(source: Source, body: string): string[] | null {
  if (source.kind === "rss") return !isFeed(body) ? null : body.split(/<item[\s>]/i).slice(1).map((item) => item.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " "));
  return hitsOf<{ title?: string; story_text?: string }>(body)?.map((h) => `${h.title ?? ""} ${h.story_text ?? ""}`) ?? null;
}
