create table public.customers (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete restrict,
 name text not null check(name=btrim(name) and char_length(name) between 2 and 120),
 phone text check(phone ~ '^55[1-9][0-9]{9,10}$'), created_at timestamptz not null default now(), unique(tenant_id,id)
);
create index customers_tenant_name_idx on public.customers(tenant_id,lower(name),id);
create table public.vehicles (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, customer_id uuid not null,
 model text not null check(model=btrim(model) and char_length(model) between 2 and 100),
 plate text not null check(plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'), created_at timestamptz not null default now(),
 foreign key(tenant_id,customer_id) references public.customers(tenant_id,id) on delete restrict,
 unique(tenant_id,plate), unique(tenant_id,customer_id,id)
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, customer_id uuid not null, vehicle_id uuid not null,
 service_id uuid not null, request_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 service_name text not null, price_cents integer not null check(price_cents>=0),
 status text not null default 'scheduled' check(status in ('scheduled','cancelled')), created_at timestamptz not null default now(),
 foreign key(tenant_id,customer_id,vehicle_id) references public.vehicles(tenant_id,customer_id,id) on delete restrict,
 foreign key(tenant_id,service_id) references public.services(tenant_id,id) on delete restrict, unique(tenant_id,request_id)
);
create index appointments_tenant_start_idx on public.appointments(tenant_id,starts_at) where status='scheduled';
create index appointments_vehicle_idx on public.appointments(tenant_id,customer_id,vehicle_id);
create index appointments_service_idx on public.appointments(tenant_id,service_id);
alter table public.customers enable row level security;
alter table public.vehicles enable row level security;
alter table public.appointments enable row level security;
revoke all on public.customers,public.vehicles,public.appointments from public,anon,authenticated;
grant select on public.customers,public.vehicles,public.appointments to authenticated;
grant select,insert,update,delete on public.customers,public.vehicles,public.appointments to service_role;
create policy customers_read_member on public.customers for select to authenticated using(exists(select 1 from public.tenants t where t.id=customers.tenant_id));
create policy vehicles_read_member on public.vehicles for select to authenticated using(exists(select 1 from public.tenants t where t.id=vehicles.tenant_id));
create policy appointments_read_member on public.appointments for select to authenticated using(exists(select 1 from public.tenants t where t.id=appointments.tenant_id));
create function public.has_appointment_capacity(p_tenant_id uuid,p_start timestamptz,p_end timestamptz,p_capacity integer)
returns boolean language sql stable security invoker set search_path=''
as $$
 with intersecting as materialized (
  select starts_at,ends_at from public.appointments where tenant_id=p_tenant_id and status='scheduled' and starts_at<p_end and ends_at>p_start
 ), points as (select p_start as instant union select starts_at from intersecting where starts_at>p_start)
 select current_user='service_role' and p_capacity>0 and p_end>p_start
 and not exists(select 1 from points p where (select count(*) from intersecting o where o.starts_at<=p.instant and o.ends_at>p.instant)>=p_capacity);
$$;
revoke all on function public.has_appointment_capacity(uuid,timestamptz,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.has_appointment_capacity(uuid,timestamptz,timestamptz,integer) to service_role;
create function public.create_manual_appointment(
 p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_service_id uuid,p_day date,p_start_minute integer
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare
 v_zone text; v_capacity integer; v_duration integer; v_price integer; v_name text; v_open integer; v_close integer;
 v_start timestamptz; v_end timestamptz; v_existing public.appointments%rowtype; v_id uuid;
begin
 if current_user<>'service_role' or p_user_id is null or p_request_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_day is null or p_start_minute is null or p_start_minute not between 0 and 1439 then raise exception 'invalid date' using errcode='22023'; end if;
 v_start := (p_day::timestamp + make_interval(mins=>p_start_minute)) at time zone v_zone;
 select * into v_existing from public.appointments where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_existing.customer_id=p_customer_id and v_existing.vehicle_id=p_vehicle_id and v_existing.service_id=p_service_id and v_existing.starts_at=v_start then return v_existing.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 if p_day>(now() at time zone v_zone)::date+90 or v_start<=now() then raise exception 'invalid date' using errcode='22023'; end if;
 select simultaneous_capacity into v_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id;
 select duration_minutes,price_cents,name into v_duration,v_price,v_name from public.services where tenant_id=p_tenant_id and id=p_service_id and active;
 select opens_minute,closes_minute into v_open,v_close from public.business_hours where tenant_id=p_tenant_id and weekday=extract(dow from p_day)::integer;
 if v_capacity is null or v_duration is null or v_open is null or p_start_minute<v_open or p_start_minute+v_duration>v_close or mod(p_start_minute-v_open,15)<>0 then
  raise exception 'outside operating hours' using errcode='22023'; end if;
 v_end := (p_day::timestamp + make_interval(mins=>p_start_minute+v_duration)) at time zone v_zone;
 if v_end-v_start<>make_interval(mins=>v_duration) then raise exception 'invalid local time' using errcode='22023'; end if;
 if not exists(select 1 from public.vehicles where tenant_id=p_tenant_id and customer_id=p_customer_id and id=p_vehicle_id) then raise exception 'invalid vehicle' using errcode='22023'; end if;
 if exists(select 1 from public.appointments where tenant_id=p_tenant_id and vehicle_id=p_vehicle_id and status='scheduled' and starts_at<v_end and ends_at>v_start) then raise exception 'vehicle already booked' using errcode='23514'; end if;
 if not public.has_appointment_capacity(p_tenant_id,v_start,v_end,v_capacity) then raise exception 'capacity exhausted' using errcode='23514'; end if;
 insert into public.appointments(tenant_id,customer_id,vehicle_id,service_id,request_id,starts_at,ends_at,service_name,price_cents)
 values(p_tenant_id,p_customer_id,p_vehicle_id,p_service_id,p_request_id,v_start,v_end,v_name,v_price) returning id into v_id;
 update public.tenant_onboarding set completed_steps=array_append(completed_steps,'first_action'),updated_at=now()
 where tenant_id=p_tenant_id and 'connect'=any(completed_steps) and not ('first_action'=any(completed_steps));
 return v_id;
end; $$;
revoke all on function public.create_manual_appointment(uuid,uuid,uuid,uuid,uuid,uuid,date,integer) from public,anon,authenticated;
grant execute on function public.create_manual_appointment(uuid,uuid,uuid,uuid,uuid,uuid,date,integer) to service_role;
create function public.register_customer_vehicle(
 p_user_id uuid,p_tenant_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_name text,p_phone text,p_model text,p_plate text
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_existing public.vehicles%rowtype;
begin
 if current_user<>'service_role' or p_user_id is null or p_customer_id is null or p_vehicle_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_existing from public.vehicles where tenant_id=p_tenant_id and id=p_vehicle_id;
 if found then
  if v_existing.customer_id=p_customer_id and v_existing.model=p_model and v_existing.plate=p_plate and exists(select 1 from public.customers where tenant_id=p_tenant_id and id=p_customer_id and name=p_name and phone is not distinct from nullif(p_phone,'')) then return p_vehicle_id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 insert into public.customers(id,tenant_id,name,phone) values(p_customer_id,p_tenant_id,p_name,nullif(p_phone,''));
 insert into public.vehicles(id,tenant_id,customer_id,model,plate) values(p_vehicle_id,p_tenant_id,p_customer_id,p_model,p_plate);
 return p_vehicle_id;
end; $$;
revoke all on function public.register_customer_vehicle(uuid,uuid,uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.register_customer_vehicle(uuid,uuid,uuid,uuid,text,text,text,text) to service_role;
