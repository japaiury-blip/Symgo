-- DEV ONLY: synthetic fixtures; rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e2000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-operation-a@example.invalid',now()),
('e2000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-operation-b@example.invalid',now()),
('e2000000-0000-4000-8000-000000000003','authenticated','authenticated','symgo-operation-c@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e2000000-0000-4000-8000-000000000001','Fixture A','fixture-op-a','America/Bahia');
select public.bootstrap_merchant('e2000000-0000-4000-8000-000000000002','Fixture B','fixture-op-b','America/Bahia');
insert into public.tenant_memberships(tenant_id,user_id,role)
select id,'e2000000-0000-4000-8000-000000000003','operator' from public.tenants where slug='fixture-op-a';
do $$declare a uuid; b uuid; h jsonb := '{"capacity":2,"days":[{"weekday":1,"opens_minute":480,"closes_minute":1080}]}'; s jsonb := '{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":45,"return_days":15}]}'; begin
select id into a from public.tenants where slug='fixture-op-a';
select id into b from public.tenants where slug='fixture-op-b';
begin perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',b,'hours',h); raise exception 'cross tenant allowed'; exception when insufficient_privilege then null; end;
begin perform public.save_initial_operation('e2000000-0000-4000-8000-000000000003',a,'hours',h); raise exception 'operator allowed'; exception when insufficient_privilege then null; end;
begin perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'services',s); raise exception 'step order failed'; exception when invalid_parameter_value then null; end;
begin perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'hours','{"capacity":2,"days":[{"weekday":1,"opens_minute":1080,"closes_minute":480}]}'); raise exception 'invalid hours accepted'; exception when check_violation then null; end;
if exists(select 1 from public.tenant_operation_settings where tenant_id=a) then raise exception 'partial settings write'; end if;
perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'hours',h);
perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'hours',h);
if (select count(*) from public.business_hours where tenant_id=a) <> 1 then raise exception 'hours duplicate'; end if;
if (select simultaneous_capacity from public.tenant_operation_settings where tenant_id=a) <> 2 then raise exception 'capacity wrong'; end if;
begin perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":45},{"name":"lavagem","price_cents":5000,"duration_minutes":45}]}'); raise exception 'duplicate service accepted'; exception when unique_violation then null; end;
if exists(select 1 from public.services where tenant_id=a) then raise exception 'partial services'; end if;
perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'services',s);
perform public.save_initial_operation('e2000000-0000-4000-8000-000000000001',a,'services',s);
if (select count(*) from public.services where tenant_id=a) <> 1 then raise exception 'service duplicate'; end if;
if (select completed_steps from public.tenant_onboarding where tenant_id=a) <> array['business','hours','services']::text[] then raise exception 'progress wrong'; end if;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e2000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
do $$begin
if exists(select 1 from public.services) or exists(select 1 from public.business_hours) or exists(select 1 from public.tenant_operation_settings) then raise exception 'RLS leak'; end if;
begin perform public.save_initial_operation('e2000000-0000-4000-8000-000000000002',gen_random_uuid(),'hours','{}'); raise exception 'RPC allowed'; exception when insufficient_privilege then null; end;
begin insert into public.services(tenant_id,name,price_cents,duration_minutes) values(gen_random_uuid(),'X',1,5); raise exception 'direct write allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role anon;
do $$begin
begin perform 1 from public.services; raise exception 'anon read allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: 15 operation setup assertions' as result;
rollback;
