-- D023: reservation snapshots with multiple distinct services.
create table public.appointment_items (
 tenant_id uuid not null, appointment_id uuid not null, service_id uuid not null,
 service_name text not null, price_cents integer not null check(price_cents>=0),
 duration_minutes integer not null check(duration_minutes between 1 and 1440),
 primary key(tenant_id,appointment_id,service_id),
 foreign key(tenant_id,appointment_id) references public.appointments(tenant_id,id) on delete restrict,
 foreign key(tenant_id,service_id) references public.services(tenant_id,id) on delete restrict
);
create index appointment_items_service_idx on public.appointment_items(tenant_id,service_id);
alter table public.appointment_items enable row level security;
revoke all on public.appointment_items from public,anon,authenticated,service_role;
grant select on public.appointment_items to authenticated;
grant select,insert on public.appointment_items to service_role;
create policy appointment_items_read_member on public.appointment_items for select to authenticated
 using(exists(select 1 from public.tenants t where t.id=appointment_items.tenant_id));
insert into public.appointment_items(tenant_id,appointment_id,service_id,service_name,price_cents,duration_minutes)
select tenant_id,id,service_id,service_name,price_cents,extract(epoch from(ends_at-starts_at))::integer/60 from public.appointments;

create function public.create_multi_service_appointment(
 p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_service_ids uuid[],p_day date,p_start_minute integer
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare
 v_zone text; v_capacity integer; v_duration integer; v_price integer; v_name text; v_open integer; v_close integer;
 v_start timestamptz; v_end timestamptz; v_existing public.appointments%rowtype; v_id uuid; v_count integer; v_primary uuid;
begin
 if current_user<>'service_role' or p_user_id is null or p_request_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_day is null or p_start_minute is null or p_start_minute not between 0 and 1439 then raise exception 'invalid date' using errcode='22023'; end if;
 if p_service_ids is null or cardinality(p_service_ids) not between 1 and 20 or array_position(p_service_ids,null) is not null
 or cardinality(p_service_ids)<>(select count(distinct x) from unnest(p_service_ids) x) then raise exception 'invalid services' using errcode='22023'; end if;
 v_start := (p_day::timestamp + make_interval(mins=>p_start_minute)) at time zone v_zone;
 select * into v_existing from public.appointments where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_existing.customer_id=p_customer_id and v_existing.vehicle_id=p_vehicle_id and (select array_agg(service_id order by service_id) from public.appointment_items where tenant_id=p_tenant_id and appointment_id=v_existing.id)=(select array_agg(x order by x) from unnest(p_service_ids) x) and v_existing.starts_at=v_start then return v_existing.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 if exists(select 1 from public.work_orders where tenant_id=p_tenant_id and request_id=p_request_id) then raise exception 'request mismatch' using errcode='22023'; end if;
 if not exists(select 1 from public.tenant_operation_settings where tenant_id=p_tenant_id and attendance_mode in ('booking','hybrid')) then raise exception 'booking disabled' using errcode='23514'; end if;
 if p_day>(now() at time zone v_zone)::date+90 or v_start<=now() then raise exception 'invalid date' using errcode='22023'; end if;
 select simultaneous_capacity into v_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id;
 select count(*),sum(duration_minutes)::integer,sum(price_cents)::integer,string_agg(name,' + ' order by id),(array_agg(id order by id))[1]
 into v_count,v_duration,v_price,v_name,v_primary from public.services where tenant_id=p_tenant_id and id=any(p_service_ids) and active and attendance_mode<>'queue';
 if v_count<>cardinality(p_service_ids) or v_duration>1440 then raise exception 'invalid services' using errcode='22023'; end if;
 select opens_minute,closes_minute into v_open,v_close from public.business_hours where tenant_id=p_tenant_id and weekday=extract(dow from p_day)::integer;
 if v_capacity is null or v_duration is null or v_open is null or p_start_minute<v_open or p_start_minute+v_duration>v_close or mod(p_start_minute-v_open,15)<>0 then
  raise exception 'outside operating hours' using errcode='22023'; end if;
 v_end := (p_day::timestamp + make_interval(mins=>p_start_minute+v_duration)) at time zone v_zone;
 if v_end-v_start<>make_interval(mins=>v_duration) then raise exception 'invalid local time' using errcode='22023'; end if;
 if not exists(select 1 from public.vehicles where tenant_id=p_tenant_id and customer_id=p_customer_id and id=p_vehicle_id) then raise exception 'invalid vehicle' using errcode='22023'; end if;
 if exists(select 1 from public.appointments where tenant_id=p_tenant_id and vehicle_id=p_vehicle_id and status='scheduled' and starts_at<v_end and ends_at>v_start) then raise exception 'vehicle already booked' using errcode='23514'; end if;
 if not public.has_hybrid_booking_capacity(p_tenant_id,p_vehicle_id,v_start,v_end,v_capacity) then raise exception 'capacity exhausted' using errcode='23514'; end if;
 insert into public.appointments(tenant_id,customer_id,vehicle_id,service_id,request_id,starts_at,ends_at,service_name,price_cents)
 values(p_tenant_id,p_customer_id,p_vehicle_id,v_primary,p_request_id,v_start,v_end,v_name,v_price) returning id into v_id;
 insert into public.appointment_items(tenant_id,appointment_id,service_id,service_name,price_cents,duration_minutes)
 select p_tenant_id,v_id,id,name,price_cents,duration_minutes from public.services where tenant_id=p_tenant_id and id=any(p_service_ids);
 update public.tenant_onboarding set completed_steps=array_append(completed_steps,'first_action'),updated_at=now()
 where tenant_id=p_tenant_id and 'connect'=any(completed_steps) and not ('first_action'=any(completed_steps));
 return v_id;
end; $$;



revoke all on function public.create_multi_service_appointment(uuid,uuid,uuid,uuid,uuid,uuid[],date,integer) from public,anon,authenticated;
grant execute on function public.create_multi_service_appointment(uuid,uuid,uuid,uuid,uuid,uuid[],date,integer) to service_role;
create or replace function public.create_manual_appointment(p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_service_id uuid,p_day date,p_start_minute integer)
returns uuid language sql security invoker set search_path='' as $$
 select public.create_multi_service_appointment(p_user_id,p_tenant_id,p_request_id,p_customer_id,p_vehicle_id,array[p_service_id],p_day,p_start_minute);
$$;
create function public.read_multi_service_slots(p_user_id uuid,p_tenant_id uuid,p_service_ids uuid[],p_vehicle_id uuid,p_day date)
returns integer[] language plpgsql stable security invoker set search_path=''
as $$
declare v_zone text; v_capacity integer; v_duration integer; v_open integer; v_close integer; v_today date; v_count integer;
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
 if p_service_ids is null or cardinality(p_service_ids) not between 1 and 20 or array_position(p_service_ids,null) is not null
 or cardinality(p_service_ids)<>(select count(distinct x) from unnest(p_service_ids) x) then return '{}'::integer[]; end if;
 select count(*),sum(duration_minutes)::integer into v_count,v_duration from public.services where tenant_id=p_tenant_id and id=any(p_service_ids) and active and attendance_mode<>'queue';
 if v_count<>cardinality(p_service_ids) or v_duration>1440 then return '{}'::integer[]; end if;
 select opens_minute,closes_minute into v_open,v_close from public.business_hours where tenant_id=p_tenant_id and weekday=extract(dow from p_day)::integer;
 if v_capacity is null or v_duration is null or v_open is null then return '{}'::integer[]; end if;
 return coalesce((
 select array_agg(m.minute order by m.minute)
 from generate_series(v_open,v_close-v_duration,15) as m(minute)
 cross join lateral (select (p_day::timestamp+make_interval(mins=>m.minute)) at time zone v_zone as s,(p_day::timestamp+make_interval(mins=>m.minute+v_duration)) at time zone v_zone as e) bounds
 where bounds.s>now() and bounds.e-bounds.s=make_interval(mins=>v_duration)
 and public.has_hybrid_booking_capacity(p_tenant_id,p_vehicle_id,bounds.s,bounds.e,v_capacity)
 and not exists(select 1 from public.appointments a where a.tenant_id=p_tenant_id and a.vehicle_id=p_vehicle_id and a.status='scheduled' and a.starts_at<bounds.e and a.ends_at>bounds.s)
 ),'{}'::integer[]);
end; $$;



revoke all on function public.read_multi_service_slots(uuid,uuid,uuid[],uuid,date) from public,anon,authenticated;
grant execute on function public.read_multi_service_slots(uuid,uuid,uuid[],uuid,date) to service_role;
create or replace function public.read_available_slots(p_user_id uuid,p_tenant_id uuid,p_service_id uuid,p_vehicle_id uuid,p_day date)
returns integer[] language sql stable security invoker set search_path='' as $$
 select public.read_multi_service_slots(p_user_id,p_tenant_id,array[p_service_id],p_vehicle_id,p_day);
$$;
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
  select tenant_id,appointment_id,service_id,service_name,price_cents,duration_minutes from public.appointment_items where tenant_id=p_tenant_id and appointment_id=v_a.id;
  if not found then raise exception 'missing reservation items' using errcode='23514'; end if;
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

