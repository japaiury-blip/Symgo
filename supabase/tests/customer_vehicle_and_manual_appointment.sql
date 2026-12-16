-- DEV ONLY: synthetic fixtures, rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e4000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-agenda-a@example.invalid',now()),
('e4000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-agenda-b@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e4000000-0000-4000-8000-000000000001','Fixture A','fixture-agenda-a','America/Bahia');
select public.bootstrap_merchant('e4000000-0000-4000-8000-000000000002','Fixture B','fixture-agenda-b','America/Bahia');
do $$declare a uuid; b uuid; s uuid; d date := (now() at time zone 'America/Bahia')::date+1;
u uuid := 'e4000000-0000-4000-8000-000000000001'; other uuid := 'e4000000-0000-4000-8000-000000000002';
c1 uuid := gen_random_uuid(); c2 uuid := gen_random_uuid(); c3 uuid := gen_random_uuid();
v1 uuid := gen_random_uuid(); v2 uuid := gen_random_uuid(); v3 uuid := gen_random_uuid(); r1 uuid := gen_random_uuid(); ap uuid; begin
select id into a from public.tenants where slug='fixture-agenda-a';
select id into b from public.tenants where slug='fixture-agenda-b';
perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',2,'days',jsonb_build_array(jsonb_build_object('weekday',extract(dow from d)::integer,'opens_minute',480,'closes_minute',1080))));
perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":60,"return_days":15}]}');
perform public.save_initial_connect(u,a,'','midnight',true,true,'','');
select id into s from public.services where tenant_id=a;
begin perform public.register_customer_vehicle(other,a,c1,v1,'Fixture 1','','Modelo 1','TST1A01'); raise exception 'cross tenant'; exception when insufficient_privilege then null; end;
perform public.register_customer_vehicle(u,a,c1,v1,'Fixture 1','','Modelo 1','TST1A01');
if public.register_customer_vehicle(u,a,c1,v1,'Fixture 1','','Modelo 1','TST1A01')<>v1 then raise exception 'retry'; end if;
begin perform public.register_customer_vehicle(u,a,gen_random_uuid(),gen_random_uuid(),'Duplicate','','Modelo 1','TST1A01'); raise exception 'plate duplicate'; exception when unique_violation then null; end;
if (select count(*) from public.customers where tenant_id=a)<>1 then raise exception 'partial customer'; end if;
perform public.register_customer_vehicle(u,a,c2,v2,'Fixture 2','','Modelo 2','TST1A02');
perform public.register_customer_vehicle(u,a,c3,v3,'Fixture 3','','Modelo 3','TST1A03');
ap:=public.create_manual_appointment(u,a,r1,c1,v1,s,d,480);
if public.create_manual_appointment(u,a,r1,c1,v1,s,d,480)<>ap then raise exception 'booking retry'; end if;
begin perform public.create_manual_appointment(u,a,r1,c1,v1,s,d,540); raise exception 'mismatch'; exception when invalid_parameter_value then null; end;
perform public.create_manual_appointment(u,a,gen_random_uuid(),c2,v2,s,d,480);
begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c3,v3,s,d,495); raise exception 'capacity exceeded'; exception when check_violation then null; end;
perform public.create_manual_appointment(u,a,gen_random_uuid(),c3,v3,s,d,540);
begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c3,v3,s,d,555); raise exception 'vehicle conflict'; exception when check_violation then null; end;
begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c1,v1,s,d,1050); raise exception 'closing'; exception when invalid_parameter_value then null; end;
begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c2,v1,s,d,600); raise exception 'wrong owner'; exception when invalid_parameter_value then null; end;
begin perform public.create_manual_appointment(other,a,gen_random_uuid(),c1,v1,s,d,600); raise exception 'cross tenant booking'; exception when insufficient_privilege then null; end;
if not exists(select 1 from public.tenant_onboarding where tenant_id=a and 'first_action'=any(completed_steps)) then raise exception 'first action missing'; end if;
if (select price_cents from public.appointments where id=ap)<>5000 then raise exception 'snapshot'; end if;
-- Two non-overlapping bookings intersect the proposed interval; peak is one, not two.
if not public.has_appointment_capacity(a,(d::timestamp+interval '9 hours') at time zone 'America/Bahia',(d::timestamp+interval '11 hours') at time zone 'America/Bahia',2) then raise exception 'false capacity conflict'; end if;
if (select count(*) from public.appointments where tenant_id=a)<>3 then raise exception 'unexpected bookings'; end if;
if 480=any(public.read_available_slots(u,a,s,v3,d)) then raise exception 'full slot offered'; end if;
if 540=any(public.read_available_slots(u,a,s,v3,d)) then raise exception 'vehicle conflict offered'; end if;
if not (540=any(public.read_available_slots(u,a,s,v1,d))) then raise exception 'free slot missing'; end if;
if 1050=any(public.read_available_slots(u,a,s,v1,d)) then raise exception 'closing slot offered'; end if;
if jsonb_array_length(public.read_agenda_day(u,a,d)->'appointments')<>3 then raise exception 'day list wrong'; end if;
begin perform public.read_agenda_day(other,a,d); raise exception 'day cross tenant'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e4000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
do $$begin
if exists(select 1 from public.customers) or exists(select 1 from public.vehicles) or exists(select 1 from public.appointments) then raise exception 'RLS leak'; end if;
begin perform public.has_appointment_capacity(gen_random_uuid(),now(),now()+interval '1 hour',2); raise exception 'RPC direct access'; exception when insufficient_privilege then null; end;
begin insert into public.customers(tenant_id,name) values(gen_random_uuid(),'Unauthorized'); raise exception 'write allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role anon;
do $$begin begin perform 1 from public.customers; raise exception 'anon read'; exception when insufficient_privilege then null; end; end$$;
reset role;
select 'PASS: 25 agenda and customer assertions' as result;
rollback;
