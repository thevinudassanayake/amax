import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { shiftMonth } from "../server/days";
import { moduleOn } from "../server/health-scope";
import { benchCandidates, benchCard } from "../server/match";

const reader = (tenantId: string, userId: string): Viewer => ({
  tenantId, userId, name: "Insights fixtures", email: "", assignments: [{ role: "Admin", legalEntityIds: null, departments: null }],
  actualRoles: ["Admin"], managedProjects: [], assignedProjects: [], reports: [],
});

/** The seeded Bench card, worked out from the demo records the way the weekly match does: the first of the next three months in which people roll off, read as the shared demo admin. Its words and lists agree and each row pins by id. */
export async function benchRows(tx: Tx, tenantId: string, today: string, adminId: string | null) {
  if (!adminId || !(await moduleOn(tx, "allocations", "allocations.allocation"))) return null;
  const v = reader(tenantId, adminId);
  for (const ahead of [1, 2, 3]) {
    const found = await benchCandidates(tx, v, shiftMonth(today.slice(0, 7), ahead), today);
    if (!found) continue;
    const { title, body, confidence, data } = benchCard(found);
    return { key: `bench:${found.month}`, title, body, confidence, data: { demo: true, ...data } };
  }
  return null;
}
