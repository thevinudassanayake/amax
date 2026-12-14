create table insights.firm (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  name text not null check (length(name) between 1 and 120),
  is_us boolean not null default false,
  fictional boolean not null default false,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table insights.market_page (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  name text not null check (length(name) between 1 and 120),
  url text not null check (url ~ '^https://\S+$'),
  fictional boolean not null default false,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  unique (tenant_id, url)
);

create table insights.article (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  site text not null check (length(site) between 1 and 120),
  url text not null check (url ~ '^https://\S+$'),
  title text not null check (length(title) between 1 and 300),
  published_on date not null,
  firms text[] not null default '{}',
  writer text not null check (writer in ('us', 'competitor', 'other')),
  fictional boolean not null default false,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  unique (tenant_id, url)
);

create table insights.review (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  site text not null check (length(site) between 1 and 120),
  url text not null check (url ~ '^https://\S+$'),
  title text not null check (length(title) between 1 and 300),
  posted_on date not null,
  stars smallint check (stars between 1 and 5),
  writer text not null check (writer in ('us', 'other')),
  fictional boolean not null default false,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  unique (tenant_id, url)
);

select core.enable_tenant_rls('insights.firm');
select core.enable_tenant_rls('insights.market_page');
select core.enable_tenant_rls('insights.article');
select core.enable_tenant_rls('insights.review');
grant select, insert, update, delete on insights.firm, insights.market_page, insights.article, insights.review to amax_app;
