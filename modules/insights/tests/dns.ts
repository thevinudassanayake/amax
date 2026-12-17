import { vi } from "vitest";
import { resolver } from "../server/fetch-guard";

export const answers = (table: Record<string, string[]>) => vi.spyOn(resolver, "addresses").mockImplementation(async (host) => table[host] ?? ["93.184.216.34"]);

answers({});
