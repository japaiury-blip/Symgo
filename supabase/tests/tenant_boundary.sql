-- DEV ONLY: synthetic fixtures, rollback; run as postgres in Supabase SQL editor.
-- Requires the three commercial foundation tables to be empty.
begin;
insert into auth.users(id,aud,role,email) values
('e0000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-test-1@example.invalid'),
('e0000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-test-2@example.invalid'),
('e0000000-0000-4000-8000-000000000003','authenticated','authenticated','symgo-test-3@example.invalid');
insert into public.tenants(id,name,slug,status) values
('f0000000-0000-4000-8000-000000000001','Fixture A','fixture-a','active'),
('f0000000-0000-4000-8000-000000000002','Fixture B','fixture-b','active'),
('f0000000-0000-4000-8000-000000000003','Fixture C','fixture-c','suspended');
insert into public.tenant_memberships(tenant_id,user_id,role,status) values
('f0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000001','owner','active'),
('f0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000002','owner','active'),
('f0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000002','operator','active'),
('f0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000001','manager','revoked'),
('f0000000-0000-4000-8000-000000000003','e0000000-0000-4000-8000-000000000001','owner','active');
insert into public.tenant_onboarding(tenant_id) select id from public.tenants;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}',true);
do $$begin
 if (select count(*) from public.tenants) <> 1 then raise exception 'owner tenant isolation failed'; end if;
 if exists(select 1 from public.tenants where slug in ('fixture-b','fixture-c')) then raise exception 'revoked/suspended tenant visible'; end if;
 if (select count(*) from public.tenant_onboarding) <> 1 then raise exception 'owner onboarding visibility failed'; end if;
 if exists(select 1 from public.tenant_memberships where user_id <> auth.uid()) then raise exception 'membership leak'; end if;
 begin update public.tenant_memberships set role='owner'; raise exception 'write allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.tenants(name,slug) values ('Unauthorized','unauthorized'); raise exception 'insert allowed'; exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
do $$begin
 if (select count(*) from public.tenants) <> 2 then raise exception 'multi tenant membership failed'; end if;
 if (select count(*) from public.tenant_onboarding) <> 1 or exists(select 1 from public.tenant_onboarding where tenant_id='f0000000-0000-4000-8000-000000000001') then raise exception 'operator onboarding access'; end if;
end$$;
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false}',true);
do $$begin if exists(select 1 from public.tenants) then raise exception 'non member tenant leak'; end if; end$$;
select set_config('request.jwt.claims','{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":true}',true);
do $$begin if exists(select 1 from public.tenants) then raise exception 'anonymous auth member leak'; end if; end$$;
reset role;
set local role anon;
do $$begin
 begin perform 1 from public.tenants; raise exception 'anon select allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: 11 isolation and permission assertions' as result;
rollback;
