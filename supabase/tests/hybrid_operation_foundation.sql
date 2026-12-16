-- DEV only. Synthetic fixtures; rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e6000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-hybrid-a@example.invalid',now()),
('e6000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-hybrid-b@example.invalid',now()),
('e6000000-0000-4000-8000-000000000003','authenticated','authenticated','symgo-hybrid-staff@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e6000000-0000-4000-8000-000000000001','Fixture A','fixture-hybrid-a','America/Bahia');
select public.bootstrap_merchant('e6000000-0000-4000-8000-000000000002','Fixture B','fixture-hybrid-b','America/Bahia');
do $$declare
 a uuid; b uuid; s uuid; s2 uuid; ap uuid; w uuid; w2 uuid;
 u uuid:='e6000000-0000-4000-8000-000000000001';
 other uuid:='e6000000-0000-4000-8000-000000000002';
 staff uuid:='e6000000-0000-4000-8000-000000000003';
 c1 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); c3 uuid:=gen_random_uuid();
 v1 uuid:=gen_random_uuid(); v2 uuid:=gen_random_uuid(); v3 uuid:=gen_random_uuid();
 rid uuid:=gen_random_uuid(); tr uuid:=gen_random_uuid();
 d date:=(now() at time zone 'America/Bahia')::date+1;
 q jsonb;
begin
 select id into a from public.tenants where slug='fixture-hybrid-a';
 select id into b from public.tenants where slug='fixture-hybrid-b';
 insert into public.tenant_memberships(tenant_id,user_id,role,status) values(a,staff,'operator','active');
 perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',1,'days',jsonb_build_array(jsonb_build_object('weekday',extract(dow from d)::integer,'opens_minute',480,'closes_minute',1080))));
 perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":60,"return_days":15},{"name":"Cera","price_cents":3000,"duration_minutes":30,"return_days":30}]}');
 perform public.save_initial_connect(u,a,'','midnight',true,true,'','');
 select id into s from public.services where tenant_id=a and name='Lavagem';
 select id into s2 from public.services where tenant_id=a and name='Cera';
 perform public.register_customer_vehicle(u,a,c1,v1,'Fixture 1','','Modelo 1','HYB1A01');
 perform public.register_customer_vehicle(u,a,c2,v2,'Fixture 2','','Modelo 2','HYB1A02');
 perform public.register_customer_vehicle(u,a,c3,v3,'Fixture 3','','Modelo 3','HYB1A03');
 -- 1-3: default safe, permission, explicit mode.
 begin perform public.receive_walk_in(u,a,rid,c1,v1,array[s]); raise exception 'booking-only allowed walkin'; exception when check_violation then null; end;
 begin perform public.set_attendance_mode(staff,a,'hybrid'); raise exception 'operator changed mode'; exception when insufficient_privilege then null; end;
 if public.set_attendance_mode(u,a,'hybrid')<>'hybrid' then raise exception 'mode not changed'; end if;
 -- 4-6: untrusted tenant/service/duplicates.
 begin perform public.receive_walk_in(other,a,rid,c1,v1,array[s]); raise exception 'cross tenant receive'; exception when insufficient_privilege then null; end;
 begin perform public.receive_walk_in(u,a,rid,c1,v1,array[s,s]); raise exception 'duplicate services'; exception when invalid_parameter_value then null; end;
 begin perform public.receive_walk_in(u,a,rid,c1,v1,array[gen_random_uuid()]); raise exception 'unknown service'; exception when invalid_parameter_value then null; end;
 -- 7-12: receive without booking, items, event, retry, mismatch, vehicle uniqueness.
 w:=public.receive_walk_in(staff,a,rid,c1,v1,array[s,s2]);
 if exists(select 1 from public.appointments where id=w) or not exists(select 1 from public.work_orders where id=w and appointment_id is null and received_at is not null and source='walk_in') then raise exception 'not independent'; end if;
 if (select count(*) from public.work_order_items where work_order_id=w)<>2 or (select sum(price_cents) from public.work_order_items where work_order_id=w)<>8000 then raise exception 'snapshot incorrect'; end if;
 if (select count(*) from public.work_order_events where work_order_id=w and next_state='received')<>1 then raise exception 'receipt event missing'; end if;
 if public.receive_walk_in(staff,a,rid,c1,v1,array[s2,s])<>w then raise exception 'retry wrong'; end if;
 begin perform public.receive_walk_in(staff,a,rid,c1,v1,array[s]); raise exception 'payload mismatch'; exception when invalid_parameter_value then null; end;
 begin perform public.receive_walk_in(u,a,gen_random_uuid(),c1,v1,array[s]); raise exception 'duplicate active vehicle'; exception when check_violation then null; end;
 -- 13-16: booking conversion and unified queue/capacity.
 ap:=public.create_manual_appointment(u,a,gen_random_uuid(),c2,v2,s,d,480);
 perform public.transition_appointment(u,a,ap,gen_random_uuid(),'scheduled','received','');
 if not exists(select 1 from public.work_orders where id=ap and appointment_id=ap and source='booking') then raise exception 'conversion missing'; end if;
 q:=public.read_operation_queue(u,a);
 if jsonb_array_length(q->'items')<>2 or (q->>'walk_ins_today')::integer<>1 or q->>'attendance_mode'<>'hybrid' then raise exception 'queue missing records'; end if;
 if not exists(select 1 from jsonb_array_elements(q->'items') x where x->>'id'=w::text and (x->>'price_cents')::integer=8000 and (x->>'estimated_minutes')::integer=90 and x->>'source'='walk_in') then raise exception 'queue snapshot wrong'; end if;
 perform public.transition_appointment(staff,a,w,tr,'received','in_service','');
 begin perform public.transition_appointment(u,a,ap,gen_random_uuid(),'received','in_service',''); raise exception 'shared capacity bypassed'; exception when check_violation then null; end;
 -- 17-20: transitions, replay, receipt even if full, ready frees bay, delivered not in queue.
 if public.transition_appointment(staff,a,w,tr,'received','in_service','')<>'in_service' then raise exception 'transition replay'; end if;
 w2:=public.receive_walk_in(u,a,gen_random_uuid(),c3,v3,array[s]);
 if (public.read_operation_queue(u,a)->>'occupied')::int<>1 then raise exception 'receipt occupies bay'; end if;
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'in_service','finishing','');
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'finishing','ready','');
 if (public.read_operation_queue(u,a)->>'occupied')::int<>0 then raise exception 'ready occupies bay'; end if;
 perform public.transition_appointment(u,a,ap,gen_random_uuid(),'received','in_service','');
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'ready','delivered','');
 q:=public.read_operation_queue(u,a);
 if jsonb_array_length(q->'items')<>2 or (q->>'walk_ins_today')::int<>2 then raise exception 'delivered queue/count wrong'; end if;
 -- 21-25: queue mode, previous reservation honored, history immutable, cancellation, cross-tenant.
 perform public.set_attendance_mode(u,a,'queue');
 if cardinality(public.read_available_slots(u,a,s,v1,d))<>0 then raise exception 'slots exposed in queue-only'; end if;
 begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c1,v1,s,d,540); raise exception 'booking in queue-only'; exception when check_violation then null; end;
 perform public.transition_appointment(u,a,ap,gen_random_uuid(),'in_service','finishing','');
 begin update public.work_order_events set reason='Alterado' where work_order_id=w; raise exception 'event mutable'; exception when insufficient_privilege then null; end;
 perform public.transition_appointment(u,a,w2,gen_random_uuid(),'received','cancelled','Cliente solicitou');
 if (public.read_operation_queue(u,a)->>'walk_ins_today')::int<>1 then raise exception 'cancelled counted'; end if;
 begin perform public.read_operation_queue(other,a); raise exception 'queue cross tenant'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e6000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
do $$begin
 if exists(select 1 from public.work_orders) or exists(select 1 from public.work_order_items) or exists(select 1 from public.work_order_events) then raise exception 'RLS leak'; end if;
 begin perform public.receive_walk_in(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),array[gen_random_uuid()]); raise exception 'direct RPC allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role anon;
do $$begin begin perform 1 from public.work_orders; raise exception 'anon order read'; exception when insufficient_privilege then null; end; end$$;
reset role;
select 'PASS: hybrid operation checks including RLS' as result;
rollback;
