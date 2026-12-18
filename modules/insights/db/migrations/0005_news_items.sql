-- News the Monday research reads (and fictional demo news), the trends agent's evidence (change 213).
create table insights.news_item (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  feed text not null check (length(feed) between 1 and 120),
  url text not null check (url ~ '^https://\S+$'),
  title text not null check (length(title) between 1 and 300),
  summary text not null default '' check (length(summary) <= 1000),
  published_on date not null,
  fictional boolean not null default false,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  unique (tenant_id, url)
);

select core.enable_tenant_rls('insights.news_item');
grant select, insert, update, delete on insights.news_item to amax_app;
