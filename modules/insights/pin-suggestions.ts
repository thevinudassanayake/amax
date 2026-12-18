import type { PinSuggestion } from "@amax/core";
import type { Viewer } from "@amax/auth";
import type { InsightRef } from "./contracts";
import { read } from "./server/read";
import { insightById } from "./server/store";

const SHORT = 90;
const short = (text: string) => (text.length > SHORT ? `${text.slice(0, SHORT - 1)}…` : text);

export const briefingOffer = (insight: Pick<InsightRef, "kind" | "suggestion"> | null) =>
  insight?.kind === "briefing" && insight.suggestion ? [{ label: short(insight.suggestion), prompt: insight.suggestion, tool: "get_insight", exclusive: true }] : [];

const ofPinnedInsight = async (viewer: Viewer, args: Record<string, unknown>) => briefingOffer(await read(viewer, (tx) => insightById(tx, viewer, String(args.insightId))));

export const pinSuggestions: PinSuggestion[] = [{ tool: "get_insight", suggest: ofPinnedInsight as PinSuggestion["suggest"] }];
