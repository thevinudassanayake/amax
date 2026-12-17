import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { BRIEFING_EVENTS, BRIEFING_KIND, writeBriefing } from "../server/agents";
import { recentEvents } from "../server/events";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };

describe.skipIf(!hasDb)("208 the briefing reads recent events (Postgres)", () => {
  const use = sharedDb();
  beforeAll(async () => { await use().t.owner`insert into ai.settings (tenant_id, zdr_confirmed) values (${T}, true) on conflict do nothing`; });

  it("AC3 the writer is given releases, rollbacks, payments and invoices with a link to each record, and a point built on one keeps it as its source", async () => {
    const db = use();
    await db.t.owner`insert into finance.payment (tenant_id, invoice_id, amount, currency, received_on, recorded_by) select tenant_id, id, 100, currency, '2026-10-15', 'test' from finance.invoice where number = 'INV-0914'`;
    const events = await withTenant(db.app, T, async (tx) => recentEvents(tx, await db.as("maya"), "2026-10-16"));
    const rollback = events.find((e) => e.title.startsWith("Rolled back in UAT"))!;
    expect(rollback).toMatchObject({ confidence: "high", asOf: "2026-10-14", sources: [{ label: "delivery releases", evidenceRef: expect.stringMatching(/^\/delivery\//) }] });
    expect(events.some((e) => e.title.startsWith("Payment received from") || e.title.startsWith("Invoice issued to"))).toBe(true);
    const proposed = { title: rollback.title, body: `${rollback.body}`, suggestion: null, confidence: "high", sources: rollback.sources };
    const call = { toolCalls: [{ type: "tool_use" as const, id: "p", name: "propose_suggestion", input: { kind: BRIEFING_KIND, target: { type: "insights.briefing", id: "week", label: "This week" }, title: rollback.title, confidence: 0.9, proposed } }] };
    const provider = fakeProvider([() => call, () => ({ text: "Done." })]);
    configureAi({ provider, db: db.app, model: "claude-haiku-5-5" });
    await writeBriefing(T, step);
    expect(JSON.stringify(provider.calls[0].messages[0])).toContain(rollback.title);
    const out = await db.call<Insights>("maya", "get_insights", {});
    expect(out.briefing.map((b) => [b.title, b.sources])).toEqual([[rollback.title, rollback.sources]]);
    expect(events.filter((e) => BRIEFING_EVENTS.includes(e.type)).map((e) => e.type).sort()).toEqual(events.filter((e) => /^(Released|Rolled|Payment milestone)/.test(e.title)).map((e) => e.type).sort());
    expect(events.filter((e) => /^(Payment received|Invoice issued)/.test(e.title)).every((e) => !BRIEFING_EVENTS.includes(e.type))).toBe(true);
    expect(await db.q(sql`select 1 from insights.insight where kind = 'briefing' and (data->>'signals')::int >= ${events.filter((e) => BRIEFING_EVENTS.includes(e.type)).length}`)).not.toHaveLength(0);
  }, 180_000);
});
