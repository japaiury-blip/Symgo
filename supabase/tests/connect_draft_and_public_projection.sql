-- DEV ONLY: synthetic fixtures and rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e3000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-connect-a@example.invalid',now()),
('e3000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-connect-b@example.invalid',now()),
('e3000000-0000-4000-8000-000000000003','authenticated','authenticated','symgo-connect-c@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e3000000-0000-4000-8000-000000000001','Fixture A','fixture-connect-a','America/Bahia');
select public.bootstrap_merchant('e3000000-0000-4000-8000-000000000002','Fixture B','fixture-connect-b','America/Bahia');
insert into public.tenant_memberships(tenant_id,user_id,role) select id,'e3000000-0000-4000-8000-000000000003','operator' from public.tenants where slug='fixture-connect-a';
do $$declare a uuid; result jsonb; begin
select id into a from public.tenants where slug='fixture-connect-a';
begin perform public.save_initial_connect('e3000000-0000-4000-8000-000000000001',a,'Bio','midnight',true,true,null,null); raise exception 'order failed'; exception when invalid_parameter_value then null; end;
perform public.save_initial_operation('e3000000-0000-4000-8000-000000000001',a,'hours','{"capacity":2,"days":[{"weekday":1,"opens_minute":480,"closes_minute":1080}]}');
perform public.save_initial_operation('e3000000-0000-4000-8000-000000000001',a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":45,"return_days":15}]}');
begin perform public.save_initial_connect('e3000000-0000-4000-8000-000000000002',a,'Bio','midnight',true,true,null,null); raise exception 'cross tenant'; exception when insufficient_privilege then null; end;
begin perform public.save_initial_connect('e3000000-0000-4000-8000-000000000003',a,'Bio','midnight',true,true,null,null); raise exception 'operator'; exception when insufficient_privilege then null; end;
begin perform public.save_initial_connect('e3000000-0000-4000-8000-000000000001',a,'Bio','invalid',true,true,null,null); raise exception 'theme invalid'; exception when check_violation then null; end;
if exists(select 1 from public.tenant_onboarding where tenant_id=a and 'connect'=any(completed_steps)) then raise exception 'partial progress'; end if;
perform public.save_initial_connect('e3000000-0000-4000-8000-000000000001',a,'Private draft','midnight',true,true,'','');
perform public.save_initial_connect('e3000000-0000-4000-8000-000000000001',a,'Retry','ocean',false,false,null,null);
if (select bio from public.connect_profiles where tenant_id=a) <> 'Private draft' then raise exception 'retry overwrite'; end if;
if not exists(select 1 from public.tenant_onboarding where tenant_id=a and 'connect'=any(completed_steps)) then raise exception 'progress absent'; end if;
if exists(select 1 from public.connect_profiles where tenant_id=a and (whatsapp is not null or address is not null)) then raise exception 'optional normalization failed'; end if;
if public.read_published_connect('fixture-connect-a') is not null then raise exception 'draft exposed'; end if;
insert into public.connect_publications(tenant_id,slug,name,bio,theme,show_services,show_hours) values(a,'fixture-connect-a','Fixture A','Public bio','midnight',true,true);
insert into public.services(tenant_id,name,price_cents,duration_minutes,active) values(a,'Hidden',100,5,false);
result := public.read_published_connect('fixture-connect-a');
if result is null or result->>'bio' <> 'Public bio' then raise exception 'public snapshot wrong'; end if;
if jsonb_array_length(result->'services') <> 1 or (result->'services'->0) ? 'return_days' or result ? 'tenant_id' then raise exception 'projection leak'; end if;
if jsonb_array_length(result->'hours') <> 1 or result ? 'capacity' then raise exception 'hours leak'; end if;
update public.connect_publications set show_services=false,show_hours=false where tenant_id=a;
result := public.read_published_connect('fixture-connect-a');
if result->'services' <> '[]'::jsonb or result->'hours' <> '[]'::jsonb then raise exception 'visibility flags'; end if;
update public.tenants set status='suspended' where id=a;
if public.read_published_connect('fixture-connect-a') is not null then raise exception 'suspended visible'; end if;
update public.tenants set status='active' where id=a;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e3000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
do $$begin
if exists(select 1 from public.connect_profiles) then raise exception 'draft cross tenant'; end if;
begin perform public.read_published_connect('fixture-connect-a'); raise exception 'public RPC direct allowed'; exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claims','{"sub":"e3000000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false}',true);
do $$begin if exists(select 1 from public.connect_profiles) then raise exception 'operator draft read'; end if; end$$;
reset role;
set local role anon;
do $$begin begin perform 1 from public.connect_profiles; raise exception 'anon draft read'; exception when insufficient_privilege then null; end; end$$;
reset role;
select 'PASS: 18 connect assertions' as result;
rollback;
