-- DEV only, synthetic fixtures, rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e8000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-d023-a@example.invalid',now()),
('e8000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-d023-b@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e8000000-0000-4000-8000-000000000001','Fixture A','fixture-d023-a','America/Bahia');
select public.bootstrap_merchant('e8000000-0000-4000-8000-000000000002','Fixture B','fixture-d023-b','America/Bahia');
do $$declare
 u uuid:='e8000000-0000-4000-8000-000000000001'; other uuid:='e8000000-0000-4000-8000-000000000002';
 a uuid; b uuid; c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); v2 uuid:=gen_random_uuid();
 s uuid; s2 uuid; s3 uuid; ap uuid; req uuid:=gen_random_uuid(); d date:=(now() at time zone 'America/Bahia')::date+1; q jsonb;
begin
 select id into a from public.tenants where slug='fixture-d023-a';
 select id into b from public.tenants where slug='fixture-d023-b';
 perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',1,'attendance_mode','hybrid','days',jsonb_build_array(jsonb_build_object('weekday',extract(dow from d)::int,'opens_minute',480,'closes_minute',1080))));
 perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":60,"return_days":15},{"name":"Cera","price_cents":3000,"duration_minutes":30,"return_days":30},{"name":"Aspiracao","price_cents":2000,"duration_minutes":15,"return_days":7,"attendance_mode":"queue"}]}');
 select id into s from public.services where tenant_id=a and name='Lavagem';
 select id into s2 from public.services where tenant_id=a and name='Cera';
 select id into s3 from public.services where tenant_id=a and name='Aspiracao';
 perform public.register_customer_vehicle(u,a,c,v,'Fixture A','','Modelo A','HYB3A01');
 perform public.register_customer_vehicle(u,a,c2,v2,'Fixture B','','Modelo B','HYB3A02');
 if cardinality(public.read_multi_service_slots(u,a,array[s,s2],v,d))=0 or 1035=any(public.read_multi_service_slots(u,a,array[s,s2],v,d)) then raise exception 'combined duration wrong'; end if;
 if cardinality(public.read_multi_service_slots(u,a,array[s,s3],v,d))<>0 then raise exception 'ineligible service slots'; end if;
 begin perform public.create_multi_service_appointment(u,a,gen_random_uuid(),c,v,array[s,s],d,480); raise exception 'duplicate service accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.create_multi_service_appointment(u,a,gen_random_uuid(),c,v,array[s,s3],d,480); raise exception 'ineligible service accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.create_multi_service_appointment(other,a,gen_random_uuid(),c,v,array[s,s2],d,480); raise exception 'cross tenant booking'; exception when insufficient_privilege then null; end;
 ap:=public.create_multi_service_appointment(u,a,req,c,v,array[s,s2],d,480);
 if not exists(select 1 from public.appointments where id=ap and price_cents=8000 and ends_at-starts_at=interval '90 min') then raise exception 'incorrect reservation totals'; end if;
 if (select count(*) from public.appointment_items where appointment_id=ap)<>2 then raise exception 'missing snapshots'; end if;
 if public.create_multi_service_appointment(u,a,req,c,v,array[s2,s],d,480)<>ap then raise exception 'retry mismatch'; end if;
 begin perform public.create_multi_service_appointment(u,a,req,c,v,array[s],d,480); raise exception 'changed payload allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c2,v2,s,d,540); raise exception 'combined capacity ignored'; exception when check_violation then null; end;
 if 540=any(public.read_available_slots(u,a,s,v2,d)) or not (570=any(public.read_available_slots(u,a,s,v2,d))) then raise exception 'incorrect occupied slot boundary'; end if;
 update public.services set price_cents=9999,duration_minutes=120 where id=s;
 perform public.transition_appointment(u,a,ap,gen_random_uuid(),'scheduled','received','');
 if (select count(*) from public.work_order_items where work_order_id=ap)<>2 or (select sum(price_cents) from public.work_order_items where work_order_id=ap)<>8000 or (select sum(duration_minutes) from public.work_order_items where work_order_id=ap)<>90 then raise exception 'snapshot changed at receipt'; end if;
 q:=public.read_operation_queue(u,a);
 if not exists(select 1 from jsonb_array_elements(q->'items') x where x->>'id'=ap::text and (x->>'price_cents')::int=8000 and (x->>'estimated_minutes')::int=90) then raise exception 'queue total mismatch'; end if;
 if jsonb_array_length(public.read_customer_profile(u,a,c)->'history')<>1 then raise exception 'duplicated history'; end if;
 begin update public.appointment_items set price_cents=0 where appointment_id=ap; raise exception 'snapshot mutable'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e8000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
do $$begin
 if exists(select 1 from public.appointment_items) then raise exception 'RLS leak'; end if;
 begin perform public.create_multi_service_appointment(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),array[gen_random_uuid()],current_date,480); raise exception 'direct RPC allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: D023 multi-service reservations, snapshots, capacity and RLS' as result;
rollback;
