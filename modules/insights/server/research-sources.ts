export type Source = { name: string; url: string; page: string; kind: "json" | "rss" };

export const SOURCES: Source[] = [
  { name: "Hacker News jobs", url: "https://hn.algolia.com/api/v1/search_by_date?tags=job&hitsPerPage=100", page: "https://news.ycombinator.com/jobs", kind: "json" },
  { name: "We Work Remotely, programming jobs", url: "https://weworkremotely.com/categories/remote-programming-jobs.rss", page: "https://weworkremotely.com/categories/remote-programming-jobs", kind: "rss" },
  { name: "TechCrunch", url: "https://feeds.feedburner.com/TechCrunch/", page: "https://techcrunch.com", kind: "rss" },
];

export const TERMS: Record<string, string[]> = {
  ".NET": [".net", "asp.net", "c#", "dotnet"], React: ["react", "next.js"], QA: ["qa engineer", "test automation", "quality assurance"],
  Data: ["data engineer", "data analyst", "data scientist", "analytics"], Mobile: ["ios", "android", "flutter", "react native", "mobile developer"],
  Delivery: ["project manager", "scrum master", "delivery manager"],
};

const escaped = (term: string) => term.replace(/\W/g, (c) => `\\${c}`);

export function mentions(items: string[], skill: string, words: Record<string, string[]> = TERMS) {
  const terms = words[skill] ?? [skill.toLowerCase()];
  const found = new RegExp(`(^|[^a-z0-9])(${terms.map(escaped).join("|")})($|[^a-z0-9])`, "i");
  return items.filter((item) => found.test(item)).length;
}

export function itemsOf(source: Source, body: string): string[] {
  if (source.kind === "rss") return body.split(/<item[\s>]/i).slice(1).map((item) => item.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " "));
  try {
    return ((JSON.parse(body).hits ?? []) as { title?: string; story_text?: string }[]).map((h) => `${h.title ?? ""} ${h.story_text ?? ""}`);
  } catch {
    return [];
  }
}
