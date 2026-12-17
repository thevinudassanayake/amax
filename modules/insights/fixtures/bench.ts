import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { benchCandidates, benchCard } from "../server/match";

const MONTH = "2027-01";

const reader = (tenantId: string): Viewer => ({
  tenantId, userId: "00000000-0000-4000-8000-000000000015", name: "Insights fixtures", email: "", assignments: [{ role: "Admin", legalEntityIds: null, departments: null }],
  actualRoles: ["Admin"], managedProjects: [], assignedProjects: [], reports: [],
});

/** The seeded Bench card, worked out from the demo records the way the weekly match does (read as a demo Admin that never signs in), so its words and lists agree and each row pins by id. */
export async function benchRows(tx: Tx, tenantId: string, today: string) {
  const found = await benchCandidates(tx, reader(tenantId), MONTH, today);
  if (!found) return null;
  const { title, body, confidence, data } = benchCard(found);
  return { title, body, confidence, data: { demo: true, ...data } };
}
