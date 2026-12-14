import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { MARGIN_LIMITS, marginMeaning, marginOf, marginText } from "../server/margin";
import { withoutMoney, withoutNames } from "../server/money";
import { cardFor, type Hit } from "../server/research";
import { checked, lineOk } from "../server/research-agent";
import { SOURCES } from "../server/research-sources";
import { Opportunities } from "../ui/Opportunities";
import { Trends } from "../ui/Trends";

const deal = (number: string, title: string, stage: string, usd: number) => ({ number, title, stage: stage as never, valueUsd: { amount: String(usd), currency: "USD" } });
const hit = (kind: "job" | "news", n: number): Hit => ({ title: `Post ${n}`, link: `https://example.com/${n}`, feed: SOURCES[kind === "news" ? 2 : 0].name, kind, source: SOURCES[kind === "news" ? 2 : 0], reason: "asks for the skill" });
const text = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").replace(/ ([,;.)])/g, "$1").replace(/\( /g, "(");
const ref = (over: Partial<InsightRef> & { data?: Record<string, unknown> }): InsightRef => ({ id: "i1", kind: "opportunity", key: "research:.NET", title: ".NET: 3 mentions this week", body: ".NET was mentioned in 3 of 147 public items read.", suggestion: null, confidence: "low", asOf: "2026-10-12", horizon: "90d", scope: null, needs: null, recordedBy: "job", sources: [{ label: "TechCrunch (public)", evidenceRef: "https://techcrunch.com" }], data: {}, ...over });

describe("213 Opportunities cards show their evidence", () => {
  it("AC8 the footer says how many mentions are jobs and how many are news, and the items are saved with their reasons", () => {
    const card = cardFor({ skill: ".NET", fit: { near: 1, all: 3 }, kept: [hit("job", 1), hit("job", 2), hit("news", 3)], itemsRead: 147, before: [], today: "2026-10-12", margin: marginOf([]), deals: 0, reviewed: true })!;
    expect(card.data?.foot).toBe("3 mentions this week: 2 jobs, 1 news · Margin potential: Low");
    expect(JSON.stringify(card)).not.toMatch(/listings/);
    expect(card.data?.items).toEqual([expect.objectContaining({ title: "Post 1", link: "https://example.com/1", kind: "job", reason: "asks for the skill" }), expect.anything(), expect.objectContaining({ kind: "news" })]);
    expect(cardFor({ skill: ".NET", fit: { near: 0, all: 1 }, kept: [hit("job", 1)], itemsRead: 10, before: [], today: "2026-10-12", margin: marginOf([]), deals: 0, reviewed: false })!.data?.foot).toBe("1 mention this week: 1 job, 0 news · Margin potential: Low");
    const html = renderToStaticMarkup(createElement(Opportunities, { items: [ref({ data: { ...card.data, actions: ["Draft offering"] } })], horizon: "90d" }));
    expect(text(html)).toContain("Job Post 1");
    expect(html).toContain('<a href="https://example.com/3">Post 3</a>');
    expect(html).toContain("Checked by the agent");
  });

  it("AC9 margin potential says its level, names Presales in brackets and names each deal", () => {
    const one = marginOf([deal("PS-0137", "Support retainer", "negotiation", 96_000)]);
    expect(marginText(one)).toBe("Low (Presales: Support retainer, PS-0137, negotiation, 96,000 USD)");
    expect(marginText(marginOf([]))).toBe("Low (Presales: no open deal needs this skill)");
    const many = marginOf([1, 2, 3, 4].map((n) => deal(`PS-000${n}`, `Deal ${n}`, "proposal", 200_000)));
    expect(marginText(many)).toMatch(/^High \(Presales: Deal 1, PS-0001, proposal, 200,000 USD; Deal 2.*; Deal 3.* and 1 more\)$/);
    expect(marginMeaning(one)).toBe(`Low: open deals for this skill add up to under ${MARGIN_LIMITS.medium.toLocaleString("en-US")}.`);
    const html = renderToStaticMarkup(createElement(Opportunities, { items: [ref({ data: { foot: "x · Margin potential: Low", margin: one } })], horizon: "90d" }));
    expect(text(html)).toContain("Margin potential: Low (Presales: Support retainer, PS-0137, negotiation, 96,000 USD)");
    expect(html).toContain('<a href="/presales/o/PS-0137">PS-0137</a>');
  });

  it("AC10 a Bench card names the free people and the confirmed deals with their reasons, and a viewer without People or Finance read sees neither names nor values", () => {
    const data = { foot: "1 open deal needs these skills · Margin potential: Low", fit: 2, margin: marginOf([deal("PS-0137", "Support retainer", "negotiation", 96_000)]), people: [{ name: "Asha P.", skills: [".NET"] }], peopleMore: 1,
      dealList: [{ number: "PS-0137", title: "Support retainer", stage: "negotiation", valueUsd: 96_000, href: "/presales/o/PS-0137", client: "Fabrikam", reason: "needs the same .NET skills", people: ["Asha P."] }] };
    const html = renderToStaticMarkup(createElement(Opportunities, { items: [ref({ key: "bench:2027-01", data })], horizon: "90d" }));
    expect(text(html)).toContain("Support retainer (PS-0137) Fabrikam, negotiation, fits Asha P. · needs the same.NET skills");
    expect(text(html)).toContain("Asha P..NET");
    const plain = withoutNames(withoutMoney(ref({ data })));
    expect(JSON.stringify(plain.data)).not.toMatch(/Asha|96000|96,000|valueUsd/);
    expect(plain.data.foot).toContain("Margin potential: hidden");
    expect(text(renderToStaticMarkup(createElement(Opportunities, { items: [plain], horizon: "90d" })))).toContain("Margin potential: hidden");
  });

  it("AC2 the agent's verdicts are checked against the candidates, and a line with a number code did not count is not used", () => {
    const c = { items: [{ id: 0, skill: ".NET", feed: "f", type: "job" as const, title: "t", text: "x" }], deals: [{ skill: ".NET", number: "PS-0001", client: "c", title: "d", service: null, stage: "lead" }] };
    const r = checked({ items: [{ id: 0, keep: false, reason: "other sense" }, { id: 7, keep: false, reason: "not a candidate" }], deals: [{ skill: ".NET", number: "PS-0001", keep: false, reason: "no" }, { skill: ".NET", number: "PS-0002", keep: false, reason: "unknown" }], lines: [{ skill: "Rust", line: "not a skill we have" }] }, c);
    expect([[...r.drop], [...r.dealDrop], r.lines.size]).toEqual([[0], [".NET|PS-0001"], 0]);
    expect([lineOk("Engineers who ship services", [3]), lineOk("3 firms want it", [3]), lineOk("400 firms want it", [3])]).toEqual([true, true, false]);
  });
});

describe("213 World trends and the blocks' explanations", () => {
  const trend = (data: Record<string, unknown>) => ref({ id: "t1", kind: "trend", key: "trend:agents", title: "Agent platforms in the enterprise", body: "Four articles say banks are buying agent platforms.", data });

  it("AC6 AC11 AC12 a trend row shows its tag, the people and the open deals counted by code, the explanation and its pin; No trends yet shows only when there are none", () => {
    const html = renderToStaticMarkup(createElement(Trends, { trends: [trend({ verdict: "take-on", people: { bench: 3, total: 9 }, deals: [{ number: "PS-0139", title: "Data platform, phase 2" }] })], horizon: "90d" }));
    expect(text(html)).toContain("Take on Agent platforms in the enterprise Four articles say banks are buying agent platforms. 3 free in the next 6 months · 9 in total with these skills Open deals that fit: Data platform, phase 2 (PS-0139)");
    expect(html).toContain('<a href="/presales/o/PS-0139">');
    expect(text(html)).toContain("How this list is made.");
    expect(html).not.toContain("No trends yet");
    expect(html).toMatch(/aria-label="[^"]*Trend: Agent platforms/);
    expect(renderToStaticMarkup(createElement(Trends, { trends: [], horizon: "90d" }))).toContain("No trends yet.");
    expect(text(renderToStaticMarkup(createElement(Opportunities, { items: [], horizon: "90d" })))).toContain("How these cards are made.");
  });
});
