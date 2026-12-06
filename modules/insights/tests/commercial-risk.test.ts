import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { commercialRisk } from "../server/risk-commercial";
import { RiskCommercial } from "../ui/RiskCommercial";

const project = (id: string, name: string) => ({ id, key: id, name, client: "Acme", billing: "t&m", managerUserId: "u1", managerName: "Maya", legalEntityId: null });
const contract = (id: string, invoiced: string) => ({ id: "c", projectId: id, legalEntityId: "e1", kind: "tm" as const, currency: "USD", value: "100.00", invoiced, open: "0" });
const sched = (id: string) => ({ id, key: id, goLiveDate: "2026-11-01", sprintStart: "2026-10-01", sprintDone: 1, tasksLeft: 1 });
const ref = (id: string, name: string, invoiced: string, withDates = true) => {
  const r = commercialRisk(project(id, name), [contract(id, invoiced)], "2026-10-30", withDates ? sched(id) : undefined)!;
  return { ...r, id, sources: r.sources } as unknown as InsightRef;
};

it("AC3 Commercial shows how far invoicing is behind the calendar, highest first, and keeps the invoiced sentence", async () => {
  expect(ref("a", "Behind", "20").data).toMatchObject({ elapsed: 94, percent: 74, invoiced: 20 });
  expect(ref("a", "Level", "94").data.percent).toBe(0);
  expect(ref("a", "No dates", "20", false).data.percent).toBeUndefined();
  const html = (await import("react-dom/server")).renderToStaticMarkup(createElement(RiskCommercial, { rows: [ref("b", "Fine One", "90"), ref("a", "Behind One", "20"), ref("c", "Undated One", "10", false)] }));
  expect(html.indexOf("Behind One")).toBeLessThan(html.indexOf("Fine One"));
  expect(html.indexOf("Fine One")).toBeLessThan(html.indexOf("Undated One"));
  expect(html).toContain("behind on invoicing");
  expect(html).toContain(">High<");
  expect(html).toContain("20% invoiced. 80% still to invoice.");
});
