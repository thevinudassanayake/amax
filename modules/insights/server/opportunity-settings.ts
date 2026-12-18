import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@amax/db";
import { defineService } from "@amax/core/server";
import { MARGIN_LIMITS, type MarginLimits } from "./margin";
import { ADMIN } from "./read";
import { SOURCES, TERMS, type Source } from "./research-sources";

export const DEALS_SHOWN = 3;

export type OpportunitySettings = { sources: Source[]; terms: Record<string, string[]>; dealsShown: number; marginLimits: MarginLimits };

const SourceSchema = z.object({
  name: z.string().min(1).max(100), url: z.string().regex(/^https:\/\/\S+$/, "use an https address"),
  page: z.string().regex(/^https:\/\/\S+$/, "use an https address"), kind: z.enum(["json", "rss"]), type: z.enum(["job", "news"]).optional(),
});

export const OpportunityInput = z.object({
  sources: z.array(SourceSchema).max(12).optional().describe("The public internet sources the weekly research reads"),
  terms: z.record(z.string().min(1).max(60), z.array(z.string().min(1).max(60)).min(1).max(20)).optional()
    .describe("For each skill, the words that count as a mention of it, like .NET: [\".net\", \"c#\"]"),
  dealsShown: z.number().int().min(1).max(10).optional().describe("How many open deals a Bench card names"),
  marginLimits: z.object({ high: z.number().positive(), medium: z.number().positive() }).refine((l) => l.high > l.medium, "high must be above medium").optional()
    .describe("Total open-deal value in USD at which margin potential reads High and Medium"),
});

export async function opportunitySettings(tx: Tx): Promise<OpportunitySettings> {
  const [s] = await tx.execute(sql`select opportunity from insights.settings`);
  const o = (s?.opportunity ?? {}) as Partial<OpportunitySettings>;
  return { sources: o.sources ?? SOURCES, terms: o.terms ?? TERMS, dealsShown: o.dealsShown ?? DEALS_SHOWN, marginLimits: o.marginLimits ?? MARGIN_LIMITS };
}

export const setOpportunitySettings = defineService({
  name: "insights.settings.opportunity", action: ADMIN, resource: "insights.settings", input: OpportunityInput,
  async run(tx, a, ctx) {
    const [prior] = await tx.execute(sql`select opportunity from insights.settings`);
    const before = (prior?.opportunity ?? null) as Record<string, unknown> | null;
    const patch = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined));
    const [row] = await tx.execute(sql`insert into insights.settings (tenant_id, opportunity) values (${ctx.tenantId}, ${JSON.stringify(patch)}::jsonb)
      on conflict (tenant_id) do update set opportunity = coalesce(settings.opportunity, '{}'::jsonb) || excluded.opportunity returning opportunity`);
    const next = row.opportunity as Record<string, unknown>;
    return { result: { changed: Object.keys(a).filter((k) => a[k as keyof typeof a] !== undefined) }, resourceId: ctx.tenantId, before, after: next };
  },
});
