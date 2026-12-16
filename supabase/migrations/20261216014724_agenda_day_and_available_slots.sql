create function public.read_agenda_day(p_user_id uuid,p_tenant_id uuid,p_day date default null)
returns jsonb language plpgsql stable security invoker set search_path=''
as $$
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
 select a.starts_at,a.id,jsonb_build_object('id',a.id,'start',a.starts_at,'end',a.ends_at,'customer',c.name,'vehicle',v.model,'plate',v.plate,'service',a.service_name,'price_cents',a.price_cents,'status',a.status) row_data
 from public.appointments a join public.customers c on c.tenant_id=a.tenant_id and c.id=a.customer_id
 join public.vehicles v on v.tenant_id=a.tenant_id and v.id=a.vehicle_id and v.customer_id=a.customer_id
 where a.tenant_id=p_tenant_id and a.starts_at>=v_start and a.starts_at<v_end
 order by a.starts_at,a.id limit 500) bounded),'[]'::jsonb),
 'truncated',(select count(*)>500 from public.appointments a where a.tenant_id=p_tenant_id and a.starts_at>=v_start and a.starts_at<v_end));
end; $$;
revoke all on function public.read_agenda_day(uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.read_agenda_day(uuid,uuid,date) to service_role;

create function public.read_available_slots(p_user_id uuid,p_tenant_id uuid,p_service_id uuid,p_vehicle_id uuid,p_day date)
returns integer[] language plpgsql stable security invoker set search_path=''
as $$
declare v_zone text; v_capacity integer; v_duration integer; v_open integer; v_close integer; v_today date;
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 select t.timezone into v_zone from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator');
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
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
revoke all on function public.read_available_slots(uuid,uuid,uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.read_available_slots(uuid,uuid,uuid,uuid,date) to service_role;
