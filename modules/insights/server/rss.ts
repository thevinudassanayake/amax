export const isFeed = (body: string) => /<(rss|feed|channel|rdf:RDF)[\s>]/i.test(body);

export const rssLink = (item: string) =>
  (/<link[^>]*>([\s\S]*?)<\/link>/i.exec(item)?.[1] ?? "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").trim();
