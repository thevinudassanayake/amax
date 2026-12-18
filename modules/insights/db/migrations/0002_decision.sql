-- 208: what a person decided about the suggestion on a Projects at risk row. It is kept by the row's
-- key (the row itself is replaced on every scan) with the suggestion it was made on, so a newer
-- suggestion waits for its own decision while the earlier decisions stay on record.
create table insights.decision (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  insight_key text not null,
  insight_id uuid references insights.insight(id) on delete set null,
  suggestion text not null check (length(suggestion) <= 500),
  decision text not null check (decision in ('accepted', 'changed', 'dismissed')),
  note text check (length(note) <= 500),
  decided_by text not null,
  decided_by_name text not null check (length(decided_by_name) between 1 and 200),
  decided_at timestamptz not null default now()
);
create index decision_key_idx on insights.decision (tenant_id, insight_key, decided_at desc);

select core.enable_tenant_rls('insights.decision');
grant select, insert on insights.decision to amax_app;
