-- 210: the reviews held on a project (client or sprint reviews) and whether the client or team attended
-- or skipped them. Insights' delivery risk counts skipped reviews as one of its signals.
create table delivery.project_review (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  project_id uuid not null references delivery.project(id),
  held_on date not null,
  attended boolean not null,
  note text check (length(note) <= 300),
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  unique (project_id, held_on)
);
create index project_review_project_idx on delivery.project_review (tenant_id, project_id, held_on desc);
select core.enable_tenant_rls('delivery.project_review');
grant select, insert, update, delete on delivery.project_review to amax_app;
