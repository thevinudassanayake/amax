import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { Opportunities } from "../ui/Opportunities";

const DEAL = "11111111-1111-4111-8111-111111111111", PERSON = "22222222-2222-4222-8222-222222222222";
const card = (dealId?: string, personId?: string) => ({
  id: "i1", kind: "opportunity", key: "bench:2026-12", title: "Bench in Dec", body: "x", suggestion: null, confidence: "medium", asOf: "2026-12-01", horizon: "30d", scope: null, needs: null, recordedBy: "agent", sources: [],
  data: { chip: "Bench in Dec", fit: 1, dealList: [{ id: dealId, number: "OPP-7", title: "Portal", stage: "Proposal", href: "/presales/o/OPP-7", skills: [], people: [] }], people: [{ id: personId, name: "Sahan", skills: ["React"] }] },
}) as unknown as InsightRef;

const CASES = [
  { name: "ids carried", deal: DEAL, person: PERSON, pins: [{ tool: "get_opportunity", args: { opportunityId: DEAL } }, { tool: "get_person", args: { personId: PERSON } }] },
  { name: "no ids carried", deal: undefined, person: undefined, pins: [] },
] as const;

describe.each(CASES)("R3 each deal and free person on a Bench card is pinned by id: $name", ({ deal, person, pins }) => {
  it("pins resolve by UUID through the presales and hr read tools", () => {
    const html = renderToStaticMarkup(createElement(Opportunities, { items: [card(deal, person)], horizon: "30d" }));
    const found = [...html.matchAll(/data-pin="([^"]+)"/g)].map((m) => JSON.parse(m[1].replaceAll("&quot;", '"'))).filter((p) => p.tool === "get_opportunity" || p.tool === "get_person");
    expect(found.map((p) => ({ tool: p.tool, args: p.args }))).toEqual(pins);
    expect(html.match(/Pinnable after the next match run/g)?.length ?? 0).toBe(pins.length ? 0 : 2);
  });
});
