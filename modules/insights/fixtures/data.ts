import type { InsightInput } from "../server/write";

type Seed = Omit<InsightInput, "sources" | "scope"> & { by: string; lk?: boolean; sources: [string, string][] };

const BRIEFING = "insights.briefing";
const point = (rank: number, impact: number, urgency: number, title: string, body: string, suggestion: string, sources: [string, string][], needs?: string): Seed =>
  ({ kind: "briefing", title, body, suggestion, confidence: "high", asOf: "2026-10-16", rank, data: { signals: 4, impact, urgency, fictional: true }, sources, by: BRIEFING, lk: true, ...(needs ? { needs } : {}) });

export const INSIGHTS: Seed[] = [
  point(1, 3, 2, "Payment milestone completed: Contoso Portal, v2.4.0 in Prod", "The 60,000 USD for v2.4.0 was paid in full on Oct 16, one day after the release reached production, and the next release, v2.5.0, is planned for Nov 25.",
    "Confirm the next milestone, v2.5.0 in Prod, and its date with the client.", [["finance milestones and payments", "/finance"]], "finance:read"),
  point(2, 3, 2, "Released to production: Contoso Portal v2.4.0", "Deployed to production on Oct 15. The next release, v2.5.0, is planned for Nov 25.",
    "Confirm the Nov 25 date for v2.5.0 with the team.", [["delivery releases", "/delivery/releases/CON/v2.4.0"]]),
  point(3, 2, 3, "Rolled back in UAT: Fleet Tracker v1.8.0", "Rolled back on Oct 14, so it has not reached production. Fleet Tracker goes live on Oct 23.",
    "Agree the cause and a date for a fixed build.", [["delivery releases", "/delivery/releases/FLT/v1.8.0"]]),
  point(4, 2, 1, "Released to production: Fleet Tracker v1.7.3", "Deployed to production on Oct 13. It stays the current version while v1.8.0 is fixed.",
    "Confirm v1.7.3 as the stable baseline for support.", [["delivery releases", "/delivery/releases/FLT/v1.7.3"]]),
];

// Fictional demo cards, shown when the AI key is not working. They carry what the agents write (the items they kept, their reasons,
// the deals and the people), each under the key the job uses, so the first real Monday run replaces them. All data.demo: true.
const MARKET = "insights.market-research", MATCH = "insights.skills-match", TRENDS = "insights.trends-agent";
const SRC: [string, string][] = [["Hacker News jobs (public)", "https://news.ycombinator.com/jobs"]];
const post = (n: number, kind: "job" | "news", feed: string, title: string, reason: string) => ({ title, link: `https://example.com/demo/${n}`, feed, kind, reason });
const margin = (word: string, total: number, deals: { number: string; title: string; stage: string; valueUsd: number; reason: string }[]) =>
  ({ word, total, limits: { high: 500_000, medium: 150_000 }, deals: deals.map((d) => ({ ...d, href: `/presales/o/${d.number}` })) });
const PS139 = { number: "PS-0139", title: "Data platform, phase 2", stage: "qualified", valueUsd: 320_000, reason: "The scope names data pipelines" };
const PS137 = { number: "PS-0137", title: "Support retainer", stage: "negotiation", valueUsd: 96_000, reason: "A retainer needs .NET support engineers" };
const card = (skill: string, fit: number, mentions: number, jobs: number, items: ReturnType<typeof post>[], m: ReturnType<typeof margin>, line: string): Seed =>
  ({ kind: "opportunity", key: `research:${skill}`, title: `${skill}: ${mentions} mentions this week`, body: `${skill} was mentioned in ${mentions} of 147 public items read.`, confidence: mentions >= 5 ? "medium" : "low", asOf: "2026-10-12", sources: SRC, by: MARKET,
    data: { demo: true, chip: "New this week", tone: "good", fit, fits: { "90d": Math.min(fit, 3), "12m": fit }, foot: `${mentions} mentions this week: ${jobs} jobs, ${mentions - jobs} news · Margin potential: ${m.word}`, action: "Draft offering", deals: m.deals.length, line, mentions, jobs, news: mentions - jobs, items, itemsMore: 0, margin: m, reviewed: true } });

export const DEMO_CARDS: Seed[] = [
  card(".NET", 39, 3, 2, [post(1, "job", "Hacker News jobs", "Senior .NET engineer, insurance platform", "Asks for .NET and Azure"), post(2, "job", "We Work Remotely", ".NET backend developer", "Names .NET as the main stack"), post(3, "news", "TechCrunch", "Banks move legacy .NET estates to the cloud", "About .NET modernisation work")],
    margin("Low", 96_000, [PS137]), "Three public items want .NET; one open deal needs it."),
  card("Data", 19, 4, 3, [post(4, "job", "Hacker News jobs", "Data engineer, streaming pipelines", "Asks for data engineering"), post(5, "job", "We Work Remotely", "Analytics engineer", "Builds data models"), post(6, "job", "Hacker News jobs", "Data platform lead", "Leads a data platform"), post(7, "news", "TechCrunch", "Retailers invest in data platforms", "About data platform demand")],
    margin("Medium", 320_000, [PS139]), "Data demand is steady and one open deal fits."),
  { kind: "opportunity", key: "bench:2027-01", title: "Bench in January: match 6 to the pipeline", body: "6 free in January (less planned than the month before): 3 .NET, 2 Data, 1 QA.", confidence: "medium", asOf: "2026-10-12", horizon: "90d", sources: [["allocations", "/allocations"], ["the presales board", "/presales"]], by: MATCH,
    data: { demo: true, chip: "Bench in Jan", tone: "warn", fit: 6, foot: "1 open deal needs these skills · Margin potential: Medium", action: "Match to pipeline", line: "Six people are free in January and one open deal needs their skills.",
      people: [{ name: "Asha P.", skills: [".NET", "Azure"] }, { name: "Ravi K.", skills: ["Data", "SQL"] }, { name: "Mei T.", skills: ["QA"] }], peopleMore: 3,
      dealList: [{ number: "PS-0139", title: "Data platform, phase 2", client: "Northwind Demo", stage: "qualified", valueUsd: 320_000, href: "/presales/o/PS-0139", skills: ["Data"], people: ["Ravi K."], reason: "The scope names data pipelines, which Ravi K. knows" }],
      margin: margin("Medium", 320_000, [PS139]), reviewed: true } },
  { kind: "trend", key: "trend:demo-agents", title: "Agent platforms in the enterprise", body: "Four articles say banks are buying agent platforms; we have people who could build them.", confidence: "medium", asOf: "2026-10-12", sources: [["Example Tech News (fictional): Regional banks pilot AI agent platforms for customer service", "https://example.org/demo-news/banks-pilot-agent-platforms"], ["Example Tech News (fictional): Insurers and banks put agent platforms out to tender", "https://example.org/demo-news/agent-platform-tenders"], ["Example Tech News (fictional): MCP servers become the usual way to connect agents to business data", "https://example.org/demo-news/mcp-connects-agents-to-business-data"], ["Example Tech News (fictional): Why enterprise buyers want AI agents with audit trails", "https://example.org/demo-news/agents-need-audit-trails"]], by: TRENDS,
    data: { demo: true, verdict: "take-on", deals: [{ number: "PS-0139", title: "Data platform, phase 2" }] } },
  { kind: "trend", key: "trend:demo-copilots", title: "Claims copilots in insurance", body: "Two news items say insurers pilot claims copilots; few of our people are free with the data skills it needs.", confidence: "medium", asOf: "2026-10-12", sources: [["Example Tech News (fictional): Insurer pilots a claims copilot to cut handling time", "https://example.org/demo-news/insurer-claims-copilot-pilot"], ["Example Tech News (fictional): Claims copilots: what the first pilots learned", "https://example.org/demo-news/claims-copilots-first-lessons"]], by: TRENDS,
    data: { demo: true, verdict: "watch", deals: [{ number: "PS-0142", title: "Claims copilot" }] } },
  { kind: "trend", key: "trend:demo-hardware", title: "Chip shortages ease", body: "Hardware news with no link to the work we sell.", confidence: "low", asOf: "2026-10-12", sources: [["Example Tech News (fictional): Chip shortages ease as factories add capacity", "https://example.org/demo-news/chip-shortages-ease"]], by: TRENDS,
    data: { demo: true, verdict: "skip", deals: [] } },
];
