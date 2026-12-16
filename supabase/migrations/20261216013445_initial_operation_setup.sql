create table public.tenant_operation_settings (
  tenant_id uuid primary key references public.tenants(id) on delete restrict,
  simultaneous_capacity integer not null check (simultaneous_capacity between 1 and 50),
  updated_at timestamptz not null default now()
);
create table public.business_hours (
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  weekday integer not null check (weekday between 0 and 6),
  opens_minute integer not null check (opens_minute between 0 and 1439),
  closes_minute integer not null check (closes_minute between 1 and 1440),
  primary key (tenant_id, weekday),
  check (opens_minute < closes_minute)
);
create table public.services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 100 and name = btrim(name)),
  price_cents integer not null check (price_cents between 0 and 100000000),
  duration_minutes integer not null check (duration_minutes between 5 and 1440),
  return_days integer check (return_days between 1 and 3650),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id,id)
);
create unique index services_tenant_name_idx on public.services (tenant_id,lower(name));
alter table public.tenant_operation_settings enable row level security;
alter table public.business_hours enable row level security;
alter table public.services enable row level security;
revoke all on public.tenant_operation_settings,public.business_hours,public.services from public,anon,authenticated;
grant select on public.tenant_operation_settings,public.business_hours,public.services to authenticated;
grant select,insert,update,delete on public.tenant_operation_settings,public.business_hours,public.services to service_role;
create policy operation_read_member on public.tenant_operation_settings for select to authenticated
using (exists (select 1 from public.tenants t where t.id = tenant_operation_settings.tenant_id));
create policy hours_read_member on public.business_hours for select to authenticated
using (exists (select 1 from public.tenants t where t.id = business_hours.tenant_id));
create policy services_read_member on public.services for select to authenticated
using (exists (select 1 from public.tenants t where t.id = services.tenant_id));

-- Initial setup only. Future edits have separate validated operations.
create function public.save_initial_operation(
  p_user_id uuid, p_tenant_id uuid, p_step text, p_payload jsonb
) returns boolean language plpgsql security invoker set search_path = ''
as $$
declare
  v_steps text[];
  v_capacity integer;
  v_count integer;
begin
  if current_user <> 'service_role' or p_user_id is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  perform 1 from public.tenants t
  join public.tenant_memberships m on m.tenant_id=t.id
  where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id
    and m.status='active' and m.role in ('owner','manager')
  for update of t,m;
  if not found then raise exception 'not authorized' using errcode='42501'; end if;
  select completed_steps into v_steps from public.tenant_onboarding
    where tenant_id=p_tenant_id for update;
  if not found or not ('business'=any(v_steps)) or p_step is null
    or p_step not in ('hours','services') then
    raise exception 'invalid step' using errcode='22023';
  end if;
  if p_step=any(v_steps) then return true; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'invalid payload' using errcode='22023';
  end if;
  if p_step='hours' then
    if jsonb_typeof(p_payload->'days') is distinct from 'array' then
      raise exception 'invalid days' using errcode='22023';
    end if;
    v_count := jsonb_array_length(p_payload->'days');
    if v_count not between 1 and 7 or jsonb_typeof(p_payload->'capacity') is distinct from 'number' then
      raise exception 'invalid hours' using errcode='22023';
    end if;
    v_capacity := (p_payload->>'capacity')::integer;
    insert into public.tenant_operation_settings(tenant_id,simultaneous_capacity)
    values(p_tenant_id,v_capacity);
    insert into public.business_hours(tenant_id,weekday,opens_minute,closes_minute)
    select p_tenant_id,d.weekday,d.opens_minute,d.closes_minute
    from jsonb_to_recordset(p_payload->'days') as d(weekday integer,opens_minute integer,closes_minute integer);
  else
    if not ('hours'=any(v_steps)) or jsonb_typeof(p_payload->'services') is distinct from 'array' then
      raise exception 'invalid service step' using errcode='22023';
    end if;
    v_count := jsonb_array_length(p_payload->'services');
    if v_count not between 1 and 20 then raise exception 'invalid service count' using errcode='22023'; end if;
    insert into public.services(tenant_id,name,price_cents,duration_minutes,return_days)
    select p_tenant_id,s.name,s.price_cents,s.duration_minutes,s.return_days
    from jsonb_to_recordset(p_payload->'services') as s(name text,price_cents integer,duration_minutes integer,return_days integer);
  end if;
  update public.tenant_onboarding set completed_steps=array_append(v_steps,p_step),updated_at=now()
    where tenant_id=p_tenant_id;
  return true;
end;
$$;
revoke all on function public.save_initial_operation(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_initial_operation(uuid,uuid,text,jsonb) to service_role;
comment on function public.save_initial_operation(uuid,uuid,text,jsonb) is 'Server-only verified identity, active owner/manager, initial hours then services; atomic and replay safe. No generic editing.';
