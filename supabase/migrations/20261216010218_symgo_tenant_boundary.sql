-- Symgo initial tenant boundary. No browser writes or public profile access yet.
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text not null unique check (
    char_length(slug) between 3 and 63
    and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and slug not in ('app','admin','www','api','auth','support','status','mail','assets','cdn','connect','dashboard')
  ),
  timezone text not null default 'America/Bahia',
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table public.tenant_memberships (
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('owner','manager','operator')),
  status text not null default 'active' check (status in ('active','revoked')),
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
create index tenant_memberships_user_active_idx
  on public.tenant_memberships (user_id, tenant_id) where status = 'active';

create table public.tenant_onboarding (
  tenant_id uuid primary key references public.tenants(id) on delete restrict,
  version integer not null default 1 check (version > 0),
  completed_steps text[] not null default '{}' check (
    completed_steps <@ array['business','hours','services','connect','first_action']::text[]
    and array_position(completed_steps, null) is null
    and cardinality(completed_steps) <= 5
  ),
  updated_at timestamptz not null default now()
);

alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.tenant_onboarding enable row level security;

revoke all on public.tenants, public.tenant_memberships, public.tenant_onboarding
  from public, anon, authenticated;
grant select on public.tenants, public.tenant_memberships, public.tenant_onboarding to authenticated;
grant select, insert, update, delete on public.tenants, public.tenant_memberships, public.tenant_onboarding to service_role;

-- Only the signed-in user's active memberships; no self-assignment or role changes.
create policy membership_read_own on public.tenant_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) and status = 'active'
    and coalesce((select auth.jwt())->>'is_anonymous', 'false') <> 'true');

create policy tenant_read_member on public.tenants
  for select to authenticated
  using (status = 'active' and exists (
    select 1 from public.tenant_memberships m
    where m.tenant_id = tenants.id and m.user_id = (select auth.uid()) and m.status = 'active'
  ));

create policy onboarding_read_owner_manager on public.tenant_onboarding
  for select to authenticated
  using (exists (
    select 1 from public.tenant_memberships m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = tenant_onboarding.tenant_id
      and m.user_id = (select auth.uid()) and m.status = 'active'
      and m.role in ('owner','manager') and t.status = 'active'
  ));

comment on table public.tenants is 'Private tenant boundary; published Connect projection will be separate.';
comment on table public.tenant_memberships is 'Merchant authorization only; no platform administrator or consumer role.';
comment on table public.tenant_onboarding is 'Server-controlled onboarding progress; no personal data.';
