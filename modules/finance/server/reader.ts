import { can, type Viewer } from "@amax/auth";
import { isSystemContext, type ServiceContext } from "@amax/core/server";

export type Reader = Viewer | ServiceContext;

export const mayRead = (r: Reader, legalEntityId: string) =>
  "actor" in r ? (r.viewer ? can(r.viewer as Viewer, "finance:read", { legalEntityId }) : isSystemContext(r)) : can(r, "finance:read", { legalEntityId });
