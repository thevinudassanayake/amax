import type { Stage } from "../contracts";

export const STAGE_CHANCE: Record<Stage, number> = { "new-idea": 10, lead: 20, qualified: 30, proposal: 50, negotiation: 80, won: 100, lost: 0 };
