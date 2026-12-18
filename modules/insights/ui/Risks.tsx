import { horizonDays } from "../server/health-scope";
import { PinButton } from "@amax/ui";
import type { Horizon, InsightRef } from "../contracts";
import { viewPin } from "../pins";
import { RISK_TABS, type RiskTab } from "../server/views";
import { RiskCommercial } from "./RiskCommercial";
import { RiskDelivery } from "./RiskDelivery";
import { RiskPeople } from "./RiskPeople";
import { num } from "./parts";

const LABEL: Record<RiskTab, string> = { delivery: "Delivery", commercial: "Commercial", people: "People" };
const VIEW = { delivery: RiskDelivery, commercial: RiskCommercial, people: RiskPeople };
const ADDS: Record<RiskTab, string> = { delivery: "Delivery: will the date hold? Finished work against the days left.", commercial: "Commercial: is invoicing keeping up with the calendar?", people: "People: do leave or low hours put the plan at risk?" };

const pct = (r: InsightRef) => (r.data.percent == null ? -1 : num(r.data.percent));

const worstPerProject = (list: InsightRef[], undated: boolean) => {
  const by = new Map<string, InsightRef>();
  for (const r of list) {
    const key = String(r.data.projectId ?? r.id), old = by.get(key);
    if ((pct(r) >= 30 || (undated && r.data.percent == null)) && (!old || pct(r) > pct(old))) by.set(key, r);
  }
  return [...by.values()];
};

export function Risks({ risks, tab, horizon }: { risks: InsightRef[]; tab: RiskTab; horizon: Horizon }) {
  const live = new Map(risks.filter((r) => r.data.tab === "delivery").map((r) => [String(r.data.projectId), r.data]));
  const rows = worstPerProject(risks.filter((r) => r.data.tab === tab).flatMap((r) => {
    const d = live.get(String(r.data.projectId));
    return d && num(d.daysLeft) > horizonDays(horizon) ? [] : [d ? { ...r, data: { ...r.data, goLive: d.goLive } } : r];
  }), tab === "commercial");
  const View = VIEW[tab];
  return (
    <section className="card flush pinnable" id="risks" aria-labelledby="risks-title">
      <div className="card-head">
        <h2 id="risks-title">Projects at risk</h2>
        <nav className="seg" aria-label="Risk view">
          {RISK_TABS.map((t) => <a key={t} href={`/insights?horizon=${horizon}&risk=${t}#risks`} aria-current={t === tab ? "page" : undefined}>{LABEL[t]}</a>)}
        </nav>
        <PinButton pin={viewPin(`Projects at risk, ${LABEL[tab].toLowerCase()}`, horizon)} />
      </div>
      <p className="muted small risk-note">{ADDS[tab]}</p>
      {rows.length ? <View rows={rows} /> : <p className="empty-line">No {LABEL[tab].toLowerCase()} projects at Medium or High risk.</p>}
    </section>
  );
}
