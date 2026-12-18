import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { contextFor } from "@amax/core/server";
import { JOBS } from "../contracts";
import { insertArticle, insertFirm, insertPage, insertReview } from "../server/market-store";
import { positionFact, promotionsFact, winRateFact } from "../server/market-facts";
import { writeInsight } from "../server/write";
import { saveNews } from "../server/news";
import { settingsOf } from "../server/read";
import { ARTICLES, FIRMS, PAGES, REVIEWS } from "./market-data";
import { NEWS } from "./news-data";

const WHO = "insights.fixtures";

export async function seedMarket(tx: Tx, tenantId: string) {
  for (const [i, name] of FIRMS.entries()) await insertFirm(tx, tenantId, WHO, { name, isUs: i === 0, fictional: true });
  for (const p of PAGES) await insertPage(tx, tenantId, WHO, { ...p, fictional: true });
  for (const a of ARTICLES) await insertArticle(tx, tenantId, WHO, { ...a, fictional: true });
  for (const r of REVIEWS) await insertReview(tx, tenantId, WHO, { ...r, fictional: true });
  const [{ n }] = await tx.execute(sql`select count(*)::int as n from insights.insight where key in ('talent:promotions', 'market:win-rate', 'market:position') and superseded_at is null`);
  if (Number(n) > 0) return;
  const ctx = contextFor.job(tenantId, JOBS.briefing), { today } = await settingsOf(tx);
  const promotions = await promotionsFact(tx, ctx, today).catch(() => []);
  for (const f of [...promotions, await winRateFact(tx, today), await positionFact(tx, today)]) if (f.insight) await writeInsight(tx, ctx, f.insight);
}

/** The fictional demo news the trends are drawn from (213). Safe to re-run: a link already saved is left alone. */
export async function seedNews(tx: Tx, tenantId: string) {
  await saveNews(tx, tenantId, WHO, NEWS.map((n) => ({ ...n, fictional: true })));
}
