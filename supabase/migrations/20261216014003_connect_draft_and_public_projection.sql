create table public.connect_profiles (
  tenant_id uuid primary key references public.tenants(id) on delete restrict,
  bio text not null default '' check (char_length(bio) <= 240),
  theme text not null default 'midnight' check (theme in ('midnight','ocean','forest','graphite')),
  show_services boolean not null default true,
  show_hours boolean not null default true,
  whatsapp text check (whatsapp ~ '^55[1-9][0-9]{9,10}$'),
  address text check (char_length(address) between 1 and 240),
  updated_at timestamptz not null default now()
);
alter table public.connect_profiles enable row level security;
revoke all on public.connect_profiles from public,anon,authenticated;
grant select on public.connect_profiles to authenticated;
grant select,insert,update,delete on public.connect_profiles to service_role;
create policy connect_draft_read_manager on public.connect_profiles for select to authenticated
using (exists (
  select 1 from public.tenant_onboarding o where o.tenant_id=connect_profiles.tenant_id
));

-- Deliberately separate public snapshot from private draft. No publish function yet.
create table public.connect_publications (
  tenant_id uuid primary key references public.tenants(id) on delete restrict,
  slug text not null unique check (char_length(slug) between 3 and 63 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  bio text not null check (char_length(bio) <= 240),
  theme text not null check (theme in ('midnight','ocean','forest','graphite')),
  show_services boolean not null,
  show_hours boolean not null,
  whatsapp text check (whatsapp ~ '^55[1-9][0-9]{9,10}$'),
  address text check (char_length(address) between 1 and 240),
  published_at timestamptz not null default now()
);
alter table public.connect_publications enable row level security;
revoke all on public.connect_publications from public,anon,authenticated;
grant select,insert,update,delete on public.connect_publications to service_role;

create function public.save_initial_connect(
  p_user_id uuid,p_tenant_id uuid,p_bio text,p_theme text,
  p_show_services boolean,p_show_hours boolean,p_whatsapp text,p_address text
) returns boolean language plpgsql security invoker set search_path=''
as $$
declare v_steps text[];
begin
  if current_user <> 'service_role' or p_user_id is null then
    raise exception 'not authorized' using errcode='42501';
  end if;
  perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
  where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active'
    and m.role in ('owner','manager') for update of t,m;
  if not found then raise exception 'not authorized' using errcode='42501'; end if;
  select completed_steps into v_steps from public.tenant_onboarding where tenant_id=p_tenant_id for update;
  if not found or not ('services'=any(v_steps)) then
    raise exception 'invalid step' using errcode='22023';
  end if;
  if 'connect'=any(v_steps) then return true; end if;
  insert into public.connect_profiles(tenant_id,bio,theme,show_services,show_hours,whatsapp,address)
  values(p_tenant_id,p_bio,p_theme,p_show_services,p_show_hours,p_whatsapp,p_address);
  update public.tenant_onboarding set completed_steps=array_append(v_steps,'connect'),updated_at=now()
  where tenant_id=p_tenant_id;
  return true;
end; $$;
revoke all on function public.save_initial_connect(uuid,uuid,text,text,boolean,boolean,text,text) from public,anon,authenticated;
grant execute on function public.save_initial_connect(uuid,uuid,text,text,boolean,boolean,text,text) to service_role;

-- Read only explicit public fields. The service endpoint will provide rate limits.
create function public.read_published_connect(p_slug text) returns jsonb
language sql stable security invoker set search_path=''
as $$
 select jsonb_build_object(
   'slug',p.slug,'name',p.name,'bio',p.bio,'theme',p.theme,
   'whatsapp',p.whatsapp,'address',p.address,'timezone',t.timezone,
   'services',case when p.show_services then coalesce((
     select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'price_cents',s.price_cents,'duration_minutes',s.duration_minutes) order by s.name,s.id)
     from public.services s where s.tenant_id=p.tenant_id and s.active
   ),'[]'::jsonb) else '[]'::jsonb end,
   'hours',case when p.show_hours then coalesce((
     select jsonb_agg(jsonb_build_object('weekday',h.weekday,'opens_minute',h.opens_minute,'closes_minute',h.closes_minute) order by h.weekday)
     from public.business_hours h where h.tenant_id=p.tenant_id
   ),'[]'::jsonb) else '[]'::jsonb end
 )
 from public.connect_publications p join public.tenants t on t.id=p.tenant_id
 where p.slug=p_slug and t.slug=p.slug and t.status='active'
   and current_user='service_role';
$$;
revoke all on function public.read_published_connect(text) from public,anon,authenticated;
grant execute on function public.read_published_connect(text) to service_role;
comment on table public.connect_publications is 'Explicit public snapshot; no publish API or public grants in this migration.';
