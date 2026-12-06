import { sql } from "drizzle-orm";
import { can, type Viewer } from "@amax/auth";
import { isSystemContext, type ServiceContext } from "@amax/core/server";
import type { Tx } from "@amax/db";

export type DeploymentEvent = { releaseId: string; projectId: string; projectKey: string; projectName: string; legalEntityId: string | null; version: string; environment: string; production: boolean; status: "deployed" | "rolled-back"; on: string };

type Reader = Viewer | ServiceContext;
const mayRead = (r: Reader, at: { legalEntityId: string | null; projectId: string }) =>
  "actor" in r ? (r.viewer ? can(r.viewer as Viewer, "delivery:read", at) : isSystemContext(r)) : can(r, "delivery:read", at);

export async function recentDeployments(tx: Tx, reader: Reader, since: string): Promise<DeploymentEvent[]> {
  const rows = await tx.execute(sql`select r.id as release_id, pr.id as project_id, pr.key, pr.name, pr.legal_entity_id, r.version, e.name as environment, e.is_prod, d.status, d.at::date::text as on
    from delivery.deployment d join delivery.release r on r.id = d.release_id join delivery.project pr on pr.id = r.project_id join delivery.environment e on e.id = d.environment_id
    where d.at >= ${since}::date and d.status <> 'testing' and (e.is_prod or d.status = 'rolled-back') order by d.at desc`);
  return rows.filter((x) => mayRead(reader, { legalEntityId: (x.legal_entity_id as string | null) ?? null, projectId: x.project_id as string })).map((x) => ({
    releaseId: x.release_id as string, projectId: x.project_id as string, projectKey: x.key as string, projectName: x.name as string, legalEntityId: (x.legal_entity_id as string | null) ?? null,
    version: x.version as string, environment: x.environment as string, production: Boolean(x.is_prod), status: x.status as DeploymentEvent["status"], on: x.on as string,
  }));
}
