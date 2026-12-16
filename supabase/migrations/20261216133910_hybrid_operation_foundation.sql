-- D021: additive hybrid operation foundation. Existing reservations remain unchanged.
alter table public.tenant_operation_settings add column attendance_mode text not null default 'booking'
 check(attendance_mode in ('queue','booking','hybrid'));

create table public.work_orders (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete restrict,
 customer_id uuid not null, vehicle_id uuid not null,
 appointment_id uuid, request_id uuid not null, created_by uuid,
 source text not null check(source in ('booking','walk_in')),
 operation_status text not null check(operation_status in ('received','in_service','finishing','ready','delivered','cancelled')),
 received_at timestamptz, created_at timestamptz not null default clock_timestamp(),
 unique(tenant_id,id), unique(tenant_id,request_id), unique(tenant_id,appointment_id),
 foreign key(tenant_id,customer_id,vehicle_id) references public.vehicles(tenant_id,customer_id,id) on delete restrict,
 foreign key(tenant_id,appointment_id) references public.appointments(tenant_id,id) on delete restrict,
 foreign key(tenant_id,created_by) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 check((source='booking' and appointment_id is not null and appointment_id=id) or (source='walk_in' and appointment_id is null and received_at is not null and created_by is not null))
);
create unique index work_orders_one_active_vehicle on public.work_orders(tenant_id,vehicle_id)
 where operation_status in ('received','in_service','finishing','ready');
create index work_orders_vehicle_idx on public.work_orders(tenant_id,customer_id,vehicle_id);
create index work_orders_actor_idx on public.work_orders(tenant_id,created_by);
create index work_orders_queue_idx on public.work_orders(tenant_id,received_at,id)
 where operation_status in ('received','in_service','finishing','ready');
create index work_orders_received_idx on public.work_orders(tenant_id,received_at);
create table public.work_order_items (
 tenant_id uuid not null, work_order_id uuid not null, service_id uuid not null,
 service_name text not null, price_cents integer not null check(price_cents>=0),
 duration_minutes integer not null check(duration_minutes between 1 and 1440),
 quantity integer not null default 1 check(quantity between 1 and 20),
 primary key(tenant_id,work_order_id,service_id),
 foreign key(tenant_id,work_order_id) references public.work_orders(tenant_id,id) on delete restrict,
 foreign key(tenant_id,service_id) references public.services(tenant_id,id) on delete restrict
);
create index work_order_items_service_idx on public.work_order_items(tenant_id,service_id);
create table public.work_order_events (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null, work_order_id uuid not null, request_id uuid not null, actor_user_id uuid not null,
 previous_state text check(previous_state in ('scheduled','received','in_service','finishing','ready')),
 next_state text not null check(next_state in ('received','in_service','finishing','ready','delivered','cancelled')),
 reason text check(reason is null or (char_length(reason) between 3 and 240 and reason=btrim(reason))),
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(tenant_id,work_order_id) references public.work_orders(tenant_id,id) on delete restrict,
 foreign key(tenant_id,actor_user_id) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 unique(tenant_id,request_id),
 check((next_state='cancelled')=(reason is not null)),
 check(previous_state is not null or next_state='received')
);
create index work_order_events_history_idx on public.work_order_events(tenant_id,work_order_id,occurred_at);
create index work_order_events_actor_idx on public.work_order_events(tenant_id,actor_user_id);
alter table public.work_orders enable row level security;
alter table public.work_order_items enable row level security;
alter table public.work_order_events enable row level security;
revoke all on public.work_orders,public.work_order_items,public.work_order_events from public,anon,authenticated,service_role;
grant select,insert,update on public.work_orders to service_role;
grant select,insert on public.work_order_items,public.work_order_events to service_role;
grant select on public.work_orders,public.work_order_items,public.work_order_events to authenticated;
create policy work_orders_read_member on public.work_orders for select to authenticated using(exists(select 1 from public.tenants t where t.id=work_orders.tenant_id));
create policy work_order_items_read_member on public.work_order_items for select to authenticated using(exists(select 1 from public.tenants t where t.id=work_order_items.tenant_id));
create policy work_order_events_read_member on public.work_order_events for select to authenticated using(exists(select 1 from public.tenants t where t.id=work_order_events.tenant_id));
-- Preserve legacy IDs and actual receipt timestamps; no invented receipt or service price.
insert into public.work_orders(id,tenant_id,customer_id,vehicle_id,appointment_id,request_id,created_by,source,operation_status,received_at,created_at)
select a.id,a.tenant_id,a.customer_id,a.vehicle_id,a.id,a.request_id,e.actor_user_id,'booking',a.operation_status,e.occurred_at,a.created_at
from public.appointments a left join lateral (
 select actor_user_id,occurred_at from public.appointment_events e where e.tenant_id=a.tenant_id and e.appointment_id=a.id and e.next_state='received' order by occurred_at,id limit 1
) e on true
where a.operation_status in ('received','in_service','finishing','ready','delivered') or (a.operation_status='cancelled' and e.occurred_at is not null);
insert into public.work_order_items(tenant_id,work_order_id,service_id,service_name,price_cents,duration_minutes)
select a.tenant_id,a.id,a.service_id,a.service_name,a.price_cents,extract(epoch from(a.ends_at-a.starts_at))::integer/60
from public.appointments a join public.work_orders w on w.tenant_id=a.tenant_id and w.appointment_id=a.id;
insert into public.work_order_events(id,tenant_id,work_order_id,request_id,actor_user_id,previous_state,next_state,reason,occurred_at)
select e.id,e.tenant_id,e.appointment_id,e.request_id,e.actor_user_id,e.previous_state,e.next_state,e.reason,e.occurred_at
from public.appointment_events e join public.work_orders w on w.tenant_id=e.tenant_id and w.appointment_id=e.appointment_id;

create function public.set_attendance_mode(p_user_id uuid,p_tenant_id uuid,p_mode text)
returns text language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_mode is null or p_mode not in ('queue','booking','hybrid') then raise exception 'invalid mode' using errcode='22023'; end if;
 update public.tenant_operation_settings set attendance_mode=p_mode where tenant_id=p_tenant_id;
 if not found then raise exception 'configure operation first' using errcode='22023'; end if;
 return p_mode;
end; $$;
revoke all on function public.set_attendance_mode(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_attendance_mode(uuid,uuid,text) to service_role;

create function public.receive_walk_in(p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_service_ids uuid[])
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_existing public.work_orders%rowtype; v_id uuid; v_zone text; v_mode text; v_count int; v_duration bigint; v_price bigint;
begin
 if current_user<>'service_role' or p_user_id is null or p_request_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_service_ids is null or cardinality(p_service_ids) not between 1 and 20 or array_position(p_service_ids,null) is not null
 or cardinality(p_service_ids)<>(select count(distinct x) from unnest(p_service_ids) x) then raise exception 'invalid services' using errcode='22023'; end if;
 select * into v_existing from public.work_orders where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_existing.source='walk_in' and v_existing.created_by=p_user_id and v_existing.customer_id=p_customer_id and v_existing.vehicle_id=p_vehicle_id
  and (select array_agg(service_id order by service_id) from public.work_order_items where tenant_id=p_tenant_id and work_order_id=v_existing.id)=(select array_agg(x order by x) from unnest(p_service_ids) x)
  then return v_existing.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 if exists(select 1 from public.appointments where tenant_id=p_tenant_id and request_id=p_request_id)
 or exists(select 1 from public.appointment_events where tenant_id=p_tenant_id and request_id=p_request_id)
 or exists(select 1 from public.work_order_events where tenant_id=p_tenant_id and request_id=p_request_id) then raise exception 'request mismatch' using errcode='22023'; end if;
 select attendance_mode into v_mode from public.tenant_operation_settings where tenant_id=p_tenant_id;
 if v_mode is null or v_mode='booking' then raise exception 'walk-in disabled' using errcode='23514'; end if;
 if not exists(select 1 from public.vehicles where tenant_id=p_tenant_id and customer_id=p_customer_id and id=p_vehicle_id) then raise exception 'invalid vehicle' using errcode='22023'; end if;
 if exists(select 1 from public.work_orders where tenant_id=p_tenant_id and vehicle_id=p_vehicle_id and operation_status in ('received','in_service','finishing','ready')) then raise exception 'vehicle already on site' using errcode='23514'; end if;
 if exists(select 1 from public.appointments where tenant_id=p_tenant_id and vehicle_id=p_vehicle_id and operation_status='scheduled' and (starts_at at time zone v_zone)::date=(now() at time zone v_zone)::date) then raise exception 'receive existing booking' using errcode='23514'; end if;
 select count(*),sum(duration_minutes),sum(price_cents) into v_count,v_duration,v_price from public.services where tenant_id=p_tenant_id and active and id=any(p_service_ids);
 if v_count<>cardinality(p_service_ids) or v_duration>1440 or v_price>2147483647 then raise exception 'invalid service selection' using errcode='22023'; end if;
 insert into public.work_orders(tenant_id,customer_id,vehicle_id,request_id,created_by,source,operation_status,received_at)
 values(p_tenant_id,p_customer_id,p_vehicle_id,p_request_id,p_user_id,'walk_in','received',clock_timestamp()) returning id into v_id;
 insert into public.work_order_items(tenant_id,work_order_id,service_id,service_name,price_cents,duration_minutes)
 select p_tenant_id,v_id,id,name,price_cents,duration_minutes from public.services where tenant_id=p_tenant_id and id=any(p_service_ids);
 insert into public.work_order_events(tenant_id,work_order_id,request_id,actor_user_id,previous_state,next_state)
 values(p_tenant_id,v_id,p_request_id,p_user_id,null,'received');
 update public.tenant_onboarding set completed_steps=array_append(completed_steps,'first_action'),updated_at=now()
 where tenant_id=p_tenant_id and 'connect'=any(completed_steps) and not ('first_action'=any(completed_steps));
 return v_id;
end; $$;
revoke all on function public.receive_walk_in(uuid,uuid,uuid,uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.receive_walk_in(uuid,uuid,uuid,uuid,uuid,uuid[]) to service_role;

create or replace function public.create_manual_appointment(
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
 if exists(select 1 from public.work_orders where tenant_id=p_tenant_id and request_id=p_request_id) then raise exception 'request mismatch' using errcode='22023'; end if;
 if not exists(select 1 from public.tenant_operation_settings where tenant_id=p_tenant_id and attendance_mode in ('booking','hybrid')) then raise exception 'booking disabled' using errcode='23514'; end if;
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

create or replace function public.read_available_slots(p_user_id uuid,p_tenant_id uuid,p_service_id uuid,p_vehicle_id uuid,p_day date)
returns integer[] language plpgsql stable security invoker set search_path=''
as $$
declare v_zone text; v_capacity integer; v_duration integer; v_open integer; v_close integer; v_today date;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator');
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if not exists(select 1 from public.tenant_operation_settings where tenant_id=p_tenant_id and attendance_mode in ('booking','hybrid')) then return '{}'::integer[]; end if;
 v_today:=(now() at time zone v_zone)::date;
 if p_day is null or p_day<v_today or p_day>v_today+90 then return '{}'::integer[]; end if;
 if not exists(select 1 from public.vehicles where tenant_id=p_tenant_id and id=p_vehicle_id) then raise exception 'invalid vehicle' using errcode='22023'; end if;
 select simultaneous_capacity into v_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id;
 select duration_minutes into v_duration from public.services where tenant_id=p_tenant_id and id=p_service_id and active;
 select opens_minute,closes_minute into v_open,v_close from public.business_hours where tenant_id=p_tenant_id and weekday=extract(dow from p_day)::integer;
 if v_capacity is null or v_duration is null or v_open is null then return '{}'::integer[]; end if;
 return coalesce((
 select array_agg(m.minute order by m.minute)
 from generate_series(v_open,v_close-v_duration,15) as m(minute)
 cross join lateral (select (p_day::timestamp+make_interval(mins=>m.minute)) at time zone v_zone as s,(p_day::timestamp+make_interval(mins=>m.minute+v_duration)) at time zone v_zone as e) bounds
 where bounds.s>now() and bounds.e-bounds.s=make_interval(mins=>v_duration)
 and public.has_appointment_capacity(p_tenant_id,bounds.s,bounds.e,v_capacity)
 and not exists(select 1 from public.appointments a where a.tenant_id=p_tenant_id and a.vehicle_id=p_vehicle_id and a.status='scheduled' and a.starts_at<bounds.e and a.ends_at>bounds.s)
 ),'{}'::integer[]);
end; $$;


create or replace function public.transition_appointment(p_user_id uuid,p_tenant_id uuid,p_appointment_id uuid,p_request_id uuid,p_expected text,p_next text,p_reason text)
returns text language plpgsql security invoker set search_path=''
as $$
declare v_current text; v_capacity integer; v_event public.appointment_events%rowtype; v_vehicle uuid; v_order public.work_orders%rowtype; v_oe public.work_order_events%rowtype; v_duration integer; v_now timestamptz:=clock_timestamp(); v_occupied integer; v_a public.appointments%rowtype;
begin
 if current_user<>'service_role' or p_user_id is null or p_request_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_oe from public.work_order_events where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_oe.work_order_id=p_appointment_id and v_oe.actor_user_id=p_user_id and v_oe.previous_state=p_expected and v_oe.next_state=p_next and v_oe.reason is not distinct from nullif(btrim(p_reason),'') then return v_oe.next_state; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 select * into v_event from public.appointment_events where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_event.appointment_id=p_appointment_id and v_event.actor_user_id=p_user_id and v_event.previous_state=p_expected and v_event.next_state=p_next and v_event.reason is not distinct from nullif(btrim(p_reason),'') then return v_event.next_state; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 select * into v_order from public.work_orders where tenant_id=p_tenant_id and id=p_appointment_id for update;
 if found then
  v_current:=v_order.operation_status; v_vehicle:=v_order.vehicle_id;
 else
  select * into v_a from public.appointments where tenant_id=p_tenant_id and id=p_appointment_id for update;
  if not found then raise exception 'not authorized' using errcode='42501'; end if;
  if v_a.operation_status<>'scheduled' then raise exception 'stale state' using errcode='23514'; end if;
  v_current:=v_a.operation_status; v_vehicle:=v_a.vehicle_id;
 end if;
 if p_expected is distinct from v_current or p_next is null then raise exception 'stale state' using errcode='23514'; end if;
 if not ((v_current='scheduled' and p_next in ('received','cancelled')) or
         (v_current='received' and p_next in ('in_service','cancelled')) or
         (v_current='in_service' and p_next='finishing') or
         (v_current='finishing' and p_next='ready') or
         (v_current='ready' and p_next='delivered')) then raise exception 'invalid transition' using errcode='23514'; end if;
 if p_next='cancelled' and (p_reason is null or char_length(btrim(p_reason)) not between 3 and 240) then raise exception 'reason required' using errcode='22023'; end if;
 if p_next<>'cancelled' and nullif(btrim(p_reason),'') is not null then raise exception 'unexpected reason' using errcode='22023'; end if;
 if p_next='received' and exists(select 1 from public.work_orders where tenant_id=p_tenant_id and vehicle_id=v_vehicle and id<>p_appointment_id and operation_status in ('received','in_service','finishing','ready')) then raise exception 'vehicle already on site' using errcode='23514'; end if;
 if p_next='in_service' then
  select simultaneous_capacity into v_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id;
  select count(*) into v_occupied from public.work_orders where tenant_id=p_tenant_id and operation_status in ('in_service','finishing');
  if v_capacity is null or v_occupied>=v_capacity then raise exception 'live capacity exhausted' using errcode='23514'; end if;
  if v_order.source='walk_in' then
   select sum(duration_minutes*quantity)::integer into v_duration from public.work_order_items where tenant_id=p_tenant_id and work_order_id=v_order.id;
   if v_duration is null or not public.has_appointment_capacity(p_tenant_id,v_now,v_now+make_interval(mins=>v_duration),v_capacity-v_occupied) then raise exception 'reserved capacity protected' using errcode='23514'; end if;
  end if;
 end if;
 if p_next='received' then
  insert into public.work_orders(id,tenant_id,customer_id,vehicle_id,appointment_id,request_id,created_by,source,operation_status,received_at)
  values(v_a.id,p_tenant_id,v_a.customer_id,v_a.vehicle_id,v_a.id,v_a.request_id,p_user_id,'booking','received',v_now);
  insert into public.work_order_items(tenant_id,work_order_id,service_id,service_name,price_cents,duration_minutes)
  values(p_tenant_id,v_a.id,v_a.service_id,v_a.service_name,v_a.price_cents,extract(epoch from(v_a.ends_at-v_a.starts_at))::integer/60);
 elsif v_order.id is not null then
  update public.work_orders set operation_status=p_next where tenant_id=p_tenant_id and id=v_order.id;
 end if;
 if p_next='received' or v_order.id is not null then
  insert into public.work_order_events(tenant_id,work_order_id,request_id,actor_user_id,previous_state,next_state,reason,occurred_at)
  values(p_tenant_id,p_appointment_id,p_request_id,p_user_id,v_current,p_next,nullif(btrim(p_reason),''),v_now);
 end if;
 -- Legacy reservation status and history remain a transactional compatibility projection.
 if v_order.source='booking' or v_a.id is not null then
  update public.appointments set operation_status=p_next,status=case when p_next='cancelled' then 'cancelled' else status end where tenant_id=p_tenant_id and id=p_appointment_id;
  insert into public.appointment_events(tenant_id,appointment_id,request_id,actor_user_id,previous_state,next_state,reason,occurred_at)
  values(p_tenant_id,p_appointment_id,p_request_id,p_user_id,v_current,p_next,nullif(btrim(p_reason),''),v_now);
 end if;
 return p_next;
end; $$;

create or replace function public.read_operation_queue(p_user_id uuid,p_tenant_id uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_zone text;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator');
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 return jsonb_build_object('items',coalesce((select jsonb_agg(row_data order by received_at,id) from (
 select w.received_at,w.id,jsonb_build_object(
 'id',w.id,'start',coalesce(w.received_at,a.starts_at,w.created_at),'end',coalesce(a.ends_at,coalesce(w.received_at,w.created_at)+make_interval(mins=>i.duration)),
 'customer',c.name,'vehicle',v.model,'plate',v.plate,'service',i.services,'price_cents',i.total,
 'status','scheduled','operation_status',w.operation_status,'source',w.source,'appointment_id',w.appointment_id,
 'received_at',w.received_at,'estimated_minutes',i.duration) row_data
 from public.work_orders w join public.customers c on c.tenant_id=w.tenant_id and c.id=w.customer_id
 join public.vehicles v on v.tenant_id=w.tenant_id and v.customer_id=w.customer_id and v.id=w.vehicle_id
 left join public.appointments a on a.tenant_id=w.tenant_id and a.id=w.appointment_id
 cross join lateral (select string_agg(service_name,' + ' order by service_id) services,sum(price_cents::bigint*quantity) total,sum(duration_minutes*quantity)::int duration from public.work_order_items where tenant_id=w.tenant_id and work_order_id=w.id) i
 where w.tenant_id=p_tenant_id and w.operation_status in ('received','in_service','finishing','ready')
 order by w.received_at nulls last,w.id limit 200) bounded),'[]'::jsonb),
 'truncated',(select count(*)>200 from public.work_orders w where w.tenant_id=p_tenant_id and w.operation_status in ('received','in_service','finishing','ready')),
 'occupied',(select count(*) from public.work_orders w where w.tenant_id=p_tenant_id and w.operation_status in ('in_service','finishing')),
 'capacity',(select simultaneous_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id),
 'attendance_mode',(select attendance_mode from public.tenant_operation_settings where tenant_id=p_tenant_id),
 'walk_ins_today',(select count(*) from public.work_orders w where w.tenant_id=p_tenant_id and w.source='walk_in' and w.operation_status<>'cancelled' and w.received_at>=((now() at time zone v_zone)::date::timestamp at time zone v_zone) and w.received_at<(((now() at time zone v_zone)::date+1)::timestamp at time zone v_zone)));
end; $$;
