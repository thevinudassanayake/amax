import type { InsightInput } from "../server/write";

// Fictional demo risk rows, replaced by the first risk scan. The briefing, trends, market position and talent cards are
// not typed here: amax works them out from its own records (209 AC-14), and a card with no data is not shown.
type Seed = Omit<InsightInput, "sources" | "scope"> & { by: string; lk?: boolean; sources: [string, string][] };

const RISKS = "insights.risk-scan";
const risk = (tab: string, key: string, title: string, percent: number, trend: string, due: string, body: string, confidence: "high" | "medium" | "low", sources: [string, string][], action: string): Seed =>
  ({ kind: "risk", key: `risk:${tab}:${key}`, title, body, confidence, asOf: "2026-10-12", data: { tab, percent, trend, due, action, project: key }, sources, by: RISKS, lk: true, ...(tab === "people" ? { needs: "hr:read" } : {}) });

export const INSIGHTS: Seed[] = [
  risk("people", "HRI", "HR Insights", 40, "worse", "Retainer", "Ayesha Rahman is planned at 120% in December", "high", [["allocations", "/allocations"]], "Review"),
  risk("people", "CON", "Contoso Portal", 26, "steady", "v2.5.0 due Nov 28", "Nimal Silva has asked for leave Oct 27–30, the week before v2.5.0", "medium", [["leave requests", "/leave"], ["allocations", "/allocations"]], "Review"),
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
    data: { demo: true, chip: "Bench in Jan", tone: "warn", fit: 6, foot: "1 open deal need these skills · Margin potential: Medium", action: "Match to pipeline", line: "Six people are free in January and one open deal needs their skills.",
      people: [{ name: "Asha P.", skills: [".NET", "Azure"] }, { name: "Ravi K.", skills: ["Data", "SQL"] }, { name: "Mei T.", skills: ["QA"] }], peopleMore: 3,
      dealList: [{ number: "PS-0139", title: "Data platform, phase 2", client: "Northwind Demo", stage: "qualified", valueUsd: 320_000, href: "/presales/o/PS-0139", skills: ["Data"], people: ["Ravi K."], reason: "The scope names data pipelines, which Ravi K. knows" }],
      margin: margin("Medium", 320_000, [PS139]), reviewed: true } },
  { kind: "trend", key: "trend:demo-agents", title: "Agent platforms in the enterprise", body: "Four articles say banks are buying agent platforms; we have people who could build them.", confidence: "medium", asOf: "2026-10-12", sources: [["TechCrunch (public)", "https://techcrunch.com"]], by: TRENDS,
    data: { demo: true, verdict: "take-on", people: { bench: 3, total: 9 }, deals: [{ number: "PS-0139", title: "Data platform, phase 2" }] } },
  { kind: "trend", key: "trend:demo-copilots", title: "Claims copilots in insurance", body: "Two news items say insurers pilot claims copilots; one of our open deals is exactly that.", confidence: "medium", asOf: "2026-10-12", sources: [["TechCrunch (public)", "https://techcrunch.com"]], by: TRENDS,
    data: { demo: true, verdict: "watch", people: { bench: 1, total: 4 }, deals: [{ number: "PS-0142", title: "Claims copilot" }] } },
  { kind: "trend", key: "trend:demo-hardware", title: "Chip shortages ease", body: "Hardware news with no link to the work we sell.", confidence: "low", asOf: "2026-10-12", sources: [["TechCrunch (public)", "https://techcrunch.com"]], by: TRENDS,
    data: { demo: true, verdict: "skip", people: { bench: 0, total: 0 }, deals: [] } },
];
