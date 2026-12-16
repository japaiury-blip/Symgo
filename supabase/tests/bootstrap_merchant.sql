-- DEV ONLY: empty database and synthetic users, rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e1000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-bootstrap-a@example.invalid',now()),
('e1000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-bootstrap-b@example.invalid',now());
set local role anon;
do $$begin
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000001','Fixture A','fixture-a','America/Bahia'); raise exception 'anon allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$begin
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000001','Fixture A','fixture-a','America/Bahia'); raise exception 'authenticated allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role service_role;
do $$declare a uuid; b uuid; begin
 a := public.bootstrap_merchant('e1000000-0000-4000-8000-000000000001','Fixture A','fixture-a','America/Bahia');
 b := public.bootstrap_merchant('e1000000-0000-4000-8000-000000000001','Fixture A','fixture-a','America/Bahia');
 if a is distinct from b then raise exception 'retry duplicated'; end if;
 if not exists(select 1 from public.tenant_memberships where tenant_id=a and user_id='e1000000-0000-4000-8000-000000000001' and role='owner') then raise exception 'owner absent'; end if;
 if not exists(select 1 from public.tenant_onboarding where tenant_id=a and completed_steps=array['business']::text[]) then raise exception 'onboarding absent'; end if;
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000001','Fixture A2','fixture-a2','America/Bahia'); raise exception 'second bootstrap allowed'; exception when insufficient_privilege then null; end;
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000002','Fixture B','fixture-a','America/Bahia'); raise exception 'duplicate slug allowed'; exception when unique_violation then null; end;
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000002','Fixture B','admin','America/Bahia'); raise exception 'reserved slug allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000002','Fixture B','fixture-b','Bad/Timezone'); raise exception 'invalid timezone allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000099','Fixture C','fixture-c','America/Bahia'); raise exception 'invalid user allowed'; exception when foreign_key_violation then null; end;
 if exists(select 1 from public.tenants where slug in ('fixture-a2','fixture-b','fixture-c')) then raise exception 'partial insert'; end if;
 update public.tenant_memberships set status='revoked' where tenant_id=a;
 begin perform public.bootstrap_merchant('e1000000-0000-4000-8000-000000000001','Fixture A','fixture-a','America/Bahia'); raise exception 'revoked user allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: 12 assertions' as result;
rollback;
