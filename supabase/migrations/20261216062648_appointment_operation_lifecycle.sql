alter table public.appointments add column operation_status text not null default 'scheduled';
update public.appointments set operation_status='cancelled' where status='cancelled';
alter table public.appointments add constraint appointment_operation_status_check
check(operation_status in ('scheduled','received','in_service','finishing','ready','delivered','cancelled') and ((status='cancelled')=(operation_status='cancelled')));
alter table public.appointments add constraint appointment_tenant_id_unique unique(tenant_id,id);
create index appointments_active_operation_idx on public.appointments(tenant_id,operation_status) where operation_status in ('received','in_service','finishing','ready');
create table public.appointment_events (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, appointment_id uuid not null,
 request_id uuid not null, actor_user_id uuid not null,
 previous_state text not null check(previous_state in ('scheduled','received','in_service','finishing','ready')),
 next_state text not null check(next_state in ('received','in_service','finishing','ready','delivered','cancelled')),
 reason text check(reason is null or (char_length(reason) between 3 and 240 and reason=btrim(reason))),
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(tenant_id,appointment_id) references public.appointments(tenant_id,id) on delete restrict,
 foreign key(tenant_id,actor_user_id) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 unique(tenant_id,request_id),
 check((next_state='cancelled')=(reason is not null))
);
create index appointment_events_history_idx on public.appointment_events(tenant_id,appointment_id,occurred_at);
create index appointment_events_actor_idx on public.appointment_events(tenant_id,actor_user_id);
alter table public.appointment_events enable row level security;
revoke all on public.appointment_events from public,anon,authenticated,service_role;
grant select,insert on public.appointment_events to service_role;
grant select on public.appointment_events to authenticated;
create policy appointment_events_read_member on public.appointment_events for select to authenticated
using(exists(select 1 from public.tenants t where t.id=appointment_events.tenant_id));
create function public.transition_appointment(p_user_id uuid,p_tenant_id uuid,p_appointment_id uuid,p_request_id uuid,p_expected text,p_next text,p_reason text)
returns text language plpgsql security invoker set search_path=''
as $$
declare v_current text; v_capacity integer; v_event public.appointment_events%rowtype; v_vehicle uuid;
begin
 if current_user<>'service_role' or p_user_id is null or p_request_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_event from public.appointment_events where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_event.appointment_id=p_appointment_id and v_event.actor_user_id=p_user_id and v_event.previous_state=p_expected and v_event.next_state=p_next and v_event.reason is not distinct from nullif(btrim(p_reason),'') then return v_event.next_state; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 select operation_status,vehicle_id into v_current,v_vehicle from public.appointments where tenant_id=p_tenant_id and id=p_appointment_id for update;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if p_expected is distinct from v_current or p_next is null then raise exception 'stale state' using errcode='23514'; end if;
 if not ((v_current='scheduled' and p_next in ('received','cancelled')) or
         (v_current='received' and p_next in ('in_service','cancelled')) or
         (v_current='in_service' and p_next='finishing') or
         (v_current='finishing' and p_next='ready') or
         (v_current='ready' and p_next='delivered')) then raise exception 'invalid transition' using errcode='23514'; end if;
 if p_next='cancelled' and (p_reason is null or char_length(btrim(p_reason)) not between 3 and 240) then raise exception 'reason required' using errcode='22023'; end if;
 if p_next<>'cancelled' and nullif(btrim(p_reason),'') is not null then raise exception 'unexpected reason' using errcode='22023'; end if;
 if p_next='received' and exists(select 1 from public.appointments where tenant_id=p_tenant_id and vehicle_id=v_vehicle and id<>p_appointment_id and operation_status in ('received','in_service','finishing','ready')) then raise exception 'vehicle already on site' using errcode='23514'; end if;
 if p_next='in_service' then
  select simultaneous_capacity into v_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id;
  if v_capacity is null or (select count(*) from public.appointments where tenant_id=p_tenant_id and operation_status in ('in_service','finishing'))>=v_capacity then raise exception 'live capacity exhausted' using errcode='23514'; end if;
 end if;
 update public.appointments set operation_status=p_next,status=case when p_next='cancelled' then 'cancelled' else status end where tenant_id=p_tenant_id and id=p_appointment_id;
 insert into public.appointment_events(tenant_id,appointment_id,request_id,actor_user_id,previous_state,next_state,reason)
 values(p_tenant_id,p_appointment_id,p_request_id,p_user_id,v_current,p_next,nullif(btrim(p_reason),''));
 return p_next;
end; $$;
revoke all on function public.transition_appointment(uuid,uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.transition_appointment(uuid,uuid,uuid,uuid,text,text,text) to service_role;
CREATE OR REPLACE FUNCTION public.read_agenda_day(p_user_id uuid, p_tenant_id uuid, p_day date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare v_zone text; v_day date; v_today date; v_start timestamptz; v_end timestamptz;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator');
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 v_today:=(now() at time zone v_zone)::date;
 v_day:=coalesce(p_day,v_today);
 if v_day<v_today-90 or v_day>v_today+90 then raise exception 'invalid day' using errcode='22023'; end if;
 v_start:=v_day::timestamp at time zone v_zone;
 v_end:=(v_day+1)::timestamp at time zone v_zone;
 return jsonb_build_object('day',v_day,'today',v_today,'timezone',v_zone,
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'price_cents',s.price_cents,'duration_minutes',s.duration_minutes) order by s.name,s.id) from public.services s where s.tenant_id=p_tenant_id and s.active),'[]'::jsonb),
 'capacity',(select simultaneous_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id),
 'appointments',coalesce((select jsonb_agg(row_data order by starts_at,id) from (
 select a.starts_at,a.id,jsonb_build_object('id',a.id,'start',a.starts_at,'end',a.ends_at,'customer',c.name,'vehicle',v.model,'plate',v.plate,'service',a.service_name,'price_cents',a.price_cents,'status',a.status,'operation_status',a.operation_status) row_data
 from public.appointments a join public.customers c on c.tenant_id=a.tenant_id and c.id=a.customer_id
 join public.vehicles v on v.tenant_id=a.tenant_id and v.id=a.vehicle_id and v.customer_id=a.customer_id
 where a.tenant_id=p_tenant_id and a.starts_at>=v_start and a.starts_at<v_end
 order by a.starts_at,a.id limit 500) bounded),'[]'::jsonb),
 'truncated',(select count(*)>500 from public.appointments a where a.tenant_id=p_tenant_id and a.starts_at>=v_start and a.starts_at<v_end));
end; $function$
;
create function public.read_operation_queue(p_user_id uuid,p_tenant_id uuid)
returns jsonb language plpgsql stable security invoker set search_path=''
as $$
begin
 if current_user<>'service_role' or p_user_id is null or not exists(
 select 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator')
 ) then raise exception 'not authorized' using errcode='42501'; end if;
 return jsonb_build_object('items',coalesce((select jsonb_agg(row_data order by starts_at,id) from (
 select a.starts_at,a.id,jsonb_build_object('id',a.id,'start',a.starts_at,'end',a.ends_at,'customer',c.name,'vehicle',v.model,'plate',v.plate,'service',a.service_name,'price_cents',a.price_cents,'status',a.status,'operation_status',a.operation_status) row_data
 from public.appointments a join public.customers c on c.tenant_id=a.tenant_id and c.id=a.customer_id join public.vehicles v on v.tenant_id=a.tenant_id and v.customer_id=a.customer_id and v.id=a.vehicle_id
 where a.tenant_id=p_tenant_id and a.operation_status in ('received','in_service','finishing','ready')
 order by a.starts_at,a.id limit 200) bounded),'[]'::jsonb),
 'truncated',(select count(*)>200 from public.appointments a where a.tenant_id=p_tenant_id and a.operation_status in ('received','in_service','finishing','ready')),
 'occupied',(select count(*) from public.appointments a where a.tenant_id=p_tenant_id and a.operation_status in ('in_service','finishing')),
 'capacity',(select simultaneous_capacity from public.tenant_operation_settings where tenant_id=p_tenant_id));
end; $$;
revoke all on function public.read_operation_queue(uuid,uuid) from public,anon,authenticated;
grant execute on function public.read_operation_queue(uuid,uuid) to service_role;
