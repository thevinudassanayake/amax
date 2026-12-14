import type { TrendReviewer } from "../server/trend-agent";
import type { NewsItem } from "../server/news";

// Fictional demo news for the week Oct 12 to 18, 2026 (the demo's "today" is Oct 16): seven articles on three topics.
// Every article is invented; the links are on example.org, which is reserved for examples.
const FEED = "Example Tech News (fictional)";
const item = (slug: string, publishedOn: string, title: string, summary: string): NewsItem => ({ feed: FEED, url: `https://example.org/demo-news/${slug}`, title, summary, publishedOn });

export const NEWS: NewsItem[] = [
  item("banks-pilot-agent-platforms", "2026-10-12", "Regional banks pilot AI agent platforms for customer service", "Three regional banks are piloting agent platforms and ask how to connect them to the data they already hold."),
  item("agent-platform-tenders", "2026-10-13", "Insurers and banks put agent platforms out to tender", "Buyers want a partner that can build and run an agent platform, with data integration and analytics included."),
  item("mcp-connects-agents-to-business-data", "2026-10-14", "MCP servers become the usual way to connect agents to business data", "Vendors and buyers settle on MCP servers as the connection between agents and business systems."),
  item("agents-need-audit-trails", "2026-10-15", "Why enterprise buyers want AI agents with audit trails", "Risk teams ask for every agent action to be recorded and reviewable before they approve a rollout."),
  item("insurer-claims-copilot-pilot", "2026-10-13", "Insurer pilots a claims copilot to cut handling time", "A mid-size insurer is trialling a copilot that drafts claim summaries for handlers."),
  item("claims-copilots-first-lessons", "2026-10-15", "Claims copilots: what the first pilots learned", "Early pilots say the gain depends on clean claims data and a clear review step."),
  item("chip-shortages-ease", "2026-10-14", "Chip shortages ease as factories add capacity", "Hardware makers report shorter waits for components; nothing here concerns software services."),
];

const urlOf = (n: NewsItem) => n.url;
const ids = (articles: { id: number; url: string }[], part: string) => articles.filter((a) => urlOf(a as never).includes(part)).map((a) => a.id);

/**
 * What the trends agent would return for the demo news, so a demo database shows the trends without an AI key.
 * It is a stand-in for the agent: it groups by the article links and names skills; the people, the deals and
 * every other number are still counted by the same code that checks a real agent's answer.
 */
export const demoTrends: TrendReviewer = async ({ articles }) => [
  { topic: "Agent platforms in the enterprise", verdict: "take-on", skills: ["Data", ".NET"], articles: [...new Set([...ids(articles, "agent"), ...ids(articles, "mcp")])],
    what: "Banks and insurers are buying agent platforms and want them connected to the data they already hold. We have people free with the skills to build them, and an open deal that fits." },
  { topic: "Claims copilots in insurance", verdict: "watch", skills: ["Data"], articles: ids(articles, "claims"),
    what: "Insurers are piloting copilots for claims handlers, and early results depend on clean data. One of our open deals is a claims copilot, but few people are free for it." },
  { topic: "Chip shortages ease", verdict: "skip", skills: [], articles: ids(articles, "chip"),
    what: "Hardware makers report shorter waits for components. It does not touch the work we sell." },
];
