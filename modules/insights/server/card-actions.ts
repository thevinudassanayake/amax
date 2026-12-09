import { canEver, type Viewer } from "@amax/auth";
import type { InsightRef } from "../contracts";

const PRESALES = "presales:read", TRAINING = "learning:programme:create";

export function actionsFor(o: InsightRef, v: Viewer): string[] {
  const deals = Number(o.data.deals ?? 0), people = Number(o.data.fit ?? 0), main = String(o.data.action ?? "Discuss");
  const mayPresales = canEver(v, PRESALES);
  return [
    ...(mayPresales || main === "Discuss" ? [main] : []),
    ...(mayPresales && deals > 0 ? ["See accounts"] : []),
    ...(canEver(v, TRAINING) && deals > people ? ["Plan training"] : []),
  ];
}
