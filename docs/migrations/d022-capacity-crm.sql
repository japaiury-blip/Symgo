-- D022: capacity, service attendance modes and customer relationship.
alter table public.services add column attendance_mode text not null default 'inherit'
 check(attendance_mode in ('inherit','queue','booking','hybrid'));

-- Only new reservations use this check. Live operations count as capacity until estimated completion;
-- overdue/missing start times block the rest of the local day. Count a converted booking once.
create function public.has_hybrid_booking_capacity(p_tenant_id uuid,p_vehicle_id uuid,p_start timestamptz,p_end timestamptz,p_capacity integer)
returns boolean language sql stable security invoker set search_path='' as $$
 with actual as materialized (
  select w.id,w.vehicle_id,now() as starts_at,
   case when x.started_at is not null and i.duration is not null and x.started_at+make_interval(mins=>i.duration)>now()
    then x.started_at+make_interval(mins=>i.duration)
    else (((now() at time zone t.timezone)::date+1)::timestamp at time zone t.timezone) end as ends_at
  from public.work_orders w join public.tenants t on t.id=w.tenant_id
  left join lateral (select min(occurred_at) started_at from public.work_order_events e
   where e.tenant_id=w.tenant_id and e.work_order_id=w.id and e.next_state='in_service') x on true
  left join lateral (select sum(duration_minutes*quantity)::int duration from public.work_order_items i
   where i.tenant_id=w.tenant_id and i.work_order_id=w.id) i on true
  where w.tenant_id=p_tenant_id and w.operation_status in ('in_service','finishing')
 ), intervals as materialized (
  select id,vehicle_id,starts_at,ends_at from public.appointments
   where tenant_id=p_tenant_id and status='scheduled' and starts_at<p_end and ends_at>p_start
  union all
  select id,vehicle_id,starts_at,ends_at from actual where starts_at<p_end and ends_at>p_start
 ), points as (select p_start as instant union select starts_at from intervals where starts_at>p_start)
 select current_user='service_role' and p_capacity>0 and p_end>p_start
 and not exists(select 1 from intervals where vehicle_id=p_vehicle_id)
 and not exists(select 1 from points p where (select count(distinct i.id) from intervals i where i.starts_at<=p.instant and i.ends_at>p.instant)>=p_capacity);
$$;
revoke all on function public.has_hybrid_booking_capacity(uuid,uuid,timestamptz,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.has_hybrid_booking_capacity(uuid,uuid,timestamptz,timestamptz,integer) to service_role;

create function public.set_service_attendance_mode(p_user_id uuid,p_tenant_id uuid,p_service_id uuid,p_mode text)
returns text language plpgsql security invoker set search_path='' as $$
declare v_mode text;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select attendance_mode into v_mode from public.tenant_operation_settings where tenant_id=p_tenant_id;
 if v_mode is null or p_mode is null or p_mode not in ('inherit','queue','booking','hybrid')
 or (v_mode='queue' and p_mode='booking') or (v_mode='booking' and p_mode='queue') then
  raise exception 'incompatible mode' using errcode='22023'; end if;
 update public.services set attendance_mode=p_mode where tenant_id=p_tenant_id and id=p_service_id and active;
 if not found then raise exception 'invalid service' using errcode='22023'; end if;
 return p_mode;
end; $$;
revoke all on function public.set_service_attendance_mode(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_service_attendance_mode(uuid,uuid,uuid,text) to service_role;

create function public.attach_customer_vehicle(p_user_id uuid,p_tenant_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_model text,p_plate text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_existing public.vehicles%rowtype;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_customer_id is null or p_vehicle_id is null or p_model is null or char_length(btrim(p_model)) not between 2 and 100
 or p_plate is null or p_plate !~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$' then raise exception 'invalid vehicle' using errcode='22023'; end if;
 if not exists(select 1 from public.customers where tenant_id=p_tenant_id and id=p_customer_id) then raise exception 'invalid customer' using errcode='22023'; end if;
 select * into v_existing from public.vehicles where tenant_id=p_tenant_id and id=p_vehicle_id;
 if found then
  if v_existing.customer_id=p_customer_id and v_existing.model=btrim(p_model) and v_existing.plate=p_plate then return v_existing.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 insert into public.vehicles(id,tenant_id,customer_id,model,plate)
 values(p_vehicle_id,p_tenant_id,p_customer_id,btrim(p_model),p_plate);
 return p_vehicle_id;
end; $$;
revoke all on function public.attach_customer_vehicle(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.attach_customer_vehicle(uuid,uuid,uuid,uuid,text,text) to service_role;

create function public.search_customers(p_user_id uuid,p_tenant_id uuid,p_query text default '')
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_query text:=lower(btrim(coalesce(p_query,''))); v_digits text;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator');
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if char_length(v_query)>120 then raise exception 'invalid query' using errcode='22023'; end if;
 v_digits:=regexp_replace(v_query,'[^0-9]','','g');
 return coalesce((select jsonb_agg(row_data order by name,id) from (
  select c.name,c.id,jsonb_build_object('id',c.id,'name',c.name,'phone',c.phone,
  'vehicle_count',(select count(*) from public.vehicles v where v.tenant_id=c.tenant_id and v.customer_id=c.id)) row_data
  from public.customers c where c.tenant_id=p_tenant_id and (
   v_query='' or strpos(lower(c.name),v_query)>0
   or (char_length(v_digits)>=4 and strpos(coalesce(c.phone,''),v_digits)>0)
   or exists(select 1 from public.vehicles v where v.tenant_id=c.tenant_id and v.customer_id=c.id
    and strpos(lower(v.plate),regexp_replace(v_query,'[^a-z0-9]','','g'))>0
    and char_length(regexp_replace(v_query,'[^a-z0-9]','','g'))>=3))
  order by c.name,c.id limit 30) x),'[]'::jsonb);
end; $$;
revoke all on function public.search_customers(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.search_customers(uuid,uuid,text) to service_role;

create function public.read_customer_profile(p_user_id uuid,p_tenant_id uuid,p_customer_id uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_customer public.customers%rowtype; v_zone text; v_history jsonb;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator');
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_customer from public.customers where tenant_id=p_tenant_id and id=p_customer_id;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select timezone into v_zone from public.tenants where id=p_tenant_id;
 with facts as materialized (
  select w.id,coalesce(w.received_at,a.starts_at,w.created_at) as at,w.vehicle_id,
   w.operation_status as state,w.source,i.services,i.price
   from public.work_orders w left join public.appointments a on a.tenant_id=w.tenant_id and a.id=w.appointment_id
   cross join lateral (select string_agg(service_name,' + ' order by service_id) services,sum(price_cents::bigint*quantity) price
    from public.work_order_items where tenant_id=w.tenant_id and work_order_id=w.id) i
   where w.tenant_id=p_tenant_id and w.customer_id=p_customer_id
  union all
  select a.id,a.starts_at,a.vehicle_id,a.operation_status,'booking',a.service_name,a.price_cents::bigint
   from public.appointments a where a.tenant_id=p_tenant_id and a.customer_id=p_customer_id
   and not exists(select 1 from public.work_orders w where w.tenant_id=a.tenant_id and w.appointment_id=a.id)
 ), bounded as (select * from facts order by at desc,id desc limit 50)
 select jsonb_build_object('history',coalesce((select jsonb_agg(jsonb_build_object(
  'id',b.id,'at',b.at,'vehicle_id',b.vehicle_id,'vehicle',v.model,'plate',v.plate,'state',b.state,
  'source',b.source,'services',b.services,'price_cents',b.price) order by b.at desc,b.id desc)
  from bounded b join public.vehicles v on v.tenant_id=p_tenant_id and v.id=b.vehicle_id and v.customer_id=p_customer_id),'[]'::jsonb),
 'history_truncated',(select count(*)>50 from facts)) into v_history;
 return v_history||jsonb_build_object('id',v_customer.id,'name',v_customer.name,'phone',v_customer.phone,'created_at',v_customer.created_at,'timezone',v_zone,
 'vehicles',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'model',v.model,'plate',v.plate) order by v.created_at,v.id)
 from (select * from public.vehicles where tenant_id=p_tenant_id and customer_id=p_customer_id order by created_at,id limit 100) v),'[]'::jsonb),
 'vehicles_truncated',(select count(*)>100 from public.vehicles where tenant_id=p_tenant_id and customer_id=p_customer_id));
end; $$;
revoke all on function public.read_customer_profile(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.read_customer_profile(uuid,uuid,uuid) to service_role;

create or replace function public.save_initial_operation(
  p_user_id uuid, p_tenant_id uuid, p_step text, p_payload jsonb
) returns boolean language plpgsql security invoker set search_path = ''
as $$
declare
  v_steps text[];
  v_capacity integer;
  v_count integer;
  v_mode text;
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
    v_mode:=coalesce(p_payload->>'attendance_mode','booking');
    if v_mode not in ('queue','booking','hybrid') then raise exception 'invalid mode' using errcode='22023'; end if;
    insert into public.tenant_operation_settings(tenant_id,simultaneous_capacity,attendance_mode)
    values(p_tenant_id,v_capacity,v_mode);
    insert into public.business_hours(tenant_id,weekday,opens_minute,closes_minute)
    select p_tenant_id,d.weekday,d.opens_minute,d.closes_minute
    from jsonb_to_recordset(p_payload->'days') as d(weekday integer,opens_minute integer,closes_minute integer);
  else
    if not ('hours'=any(v_steps)) or jsonb_typeof(p_payload->'services') is distinct from 'array' then
      raise exception 'invalid service step' using errcode='22023';
    end if;
    v_count := jsonb_array_length(p_payload->'services');
    if v_count not between 1 and 20 then raise exception 'invalid service count' using errcode='22023'; end if;
    select attendance_mode into v_mode from public.tenant_operation_settings where tenant_id=p_tenant_id;
    if exists(select 1 from jsonb_to_recordset(p_payload->'services') as s(attendance_mode text)
     where (v_mode='queue' and s.attendance_mode='booking') or (v_mode='booking' and s.attendance_mode='queue')) then raise exception 'incompatible mode' using errcode='22023'; end if;
    insert into public.services(tenant_id,name,price_cents,duration_minutes,return_days,attendance_mode)
    select p_tenant_id,s.name,s.price_cents,s.duration_minutes,s.return_days,coalesce(s.attendance_mode,'inherit')
    from jsonb_to_recordset(p_payload->'services') as s(name text,price_cents integer,duration_minutes integer,return_days integer,attendance_mode text);
  end if;
  update public.tenant_onboarding set completed_steps=array_append(v_steps,p_step),updated_at=now()
    where tenant_id=p_tenant_id;
  return true;
end;
$$;

create or replace function public.set_attendance_mode(p_user_id uuid,p_tenant_id uuid,p_mode text)
returns text language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_mode is null or p_mode not in ('queue','booking','hybrid') then raise exception 'invalid mode' using errcode='22023'; end if;
 if exists(select 1 from public.services where tenant_id=p_tenant_id and active and ((p_mode='queue' and attendance_mode='booking') or (p_mode='booking' and attendance_mode='queue'))) then raise exception 'incompatible service modes' using errcode='22023'; end if;
 update public.tenant_operation_settings set attendance_mode=p_mode where tenant_id=p_tenant_id;
 if not found then raise exception 'configure operation first' using errcode='22023'; end if;
 return p_mode;
end; $$;

create or replace function public.receive_walk_in(p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_customer_id uuid,p_vehicle_id uuid,p_service_ids uuid[])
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
 select count(*),sum(duration_minutes),sum(price_cents) into v_count,v_duration,v_price from public.services where tenant_id=p_tenant_id and active and attendance_mode<>'booking' and id=any(p_service_ids);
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
 select duration_minutes,price_cents,name into v_duration,v_price,v_name from public.services where tenant_id=p_tenant_id and id=p_service_id and active and attendance_mode<>'queue';
 select opens_minute,closes_minute into v_open,v_close from public.business_hours where tenant_id=p_tenant_id and weekday=extract(dow from p_day)::integer;
 if v_capacity is null or v_duration is null or v_open is null or p_start_minute<v_open or p_start_minute+v_duration>v_close or mod(p_start_minute-v_open,15)<>0 then
  raise exception 'outside operating hours' using errcode='22023'; end if;
 v_end := (p_day::timestamp + make_interval(mins=>p_start_minute+v_duration)) at time zone v_zone;
 if v_end-v_start<>make_interval(mins=>v_duration) then raise exception 'invalid local time' using errcode='22023'; end if;
 if not exists(select 1 from public.vehicles where tenant_id=p_tenant_id and customer_id=p_customer_id and id=p_vehicle_id) then raise exception 'invalid vehicle' using errcode='22023'; end if;
 if exists(select 1 from public.appointments where tenant_id=p_tenant_id and vehicle_id=p_vehicle_id and status='scheduled' and starts_at<v_end and ends_at>v_start) then raise exception 'vehicle already booked' using errcode='23514'; end if;
 if not public.has_hybrid_booking_capacity(p_tenant_id,p_vehicle_id,v_start,v_end,v_capacity) then raise exception 'capacity exhausted' using errcode='23514'; end if;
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
 select duration_minutes into v_duration from public.services where tenant_id=p_tenant_id and id=p_service_id and active and attendance_mode<>'queue';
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


