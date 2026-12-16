-- DEV only, transaction rolled back.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('ed000000-0000-4000-8000-000000000001','authenticated','authenticated','finance-a@example.invalid',now()),
('ed000000-0000-4000-8000-000000000002','authenticated','authenticated','finance-b@example.invalid',now()),
('ed000000-0000-4000-8000-000000000003','authenticated','authenticated','finance-staff@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('ed000000-0000-4000-8000-000000000001','Fixture Finance','fixture-finance-a','America/Bahia');
select public.bootstrap_merchant('ed000000-0000-4000-8000-000000000002','Fixture Other','fixture-finance-b','America/Bahia');
do $$declare
 u uuid:='ed000000-0000-4000-8000-000000000001'; other uuid:='ed000000-0000-4000-8000-000000000002'; staff uuid:='ed000000-0000-4000-8000-000000000003';
 a uuid; b uuid; s uuid; sale uuid; p uuid; e uuid; rev uuid; req uuid:=gen_random_uuid(); rr uuid:=gen_random_uuid(); j jsonb; d date:=(now() at time zone 'America/Bahia')::date; mon date;
begin
 select id into a from public.tenants where slug='fixture-finance-a';
 select id into b from public.tenants where slug='fixture-finance-b';
 insert into public.tenant_memberships(tenant_id,user_id,role,status) values(a,staff,'operator','active');
 perform public.set_payment_permission(u,a,staff,true);
 mon:=date_trunc('month',d)::date;
 j:=public.read_finance_month(u,a,null,0);
 if (j->>'income_cents')::int<>0 or (j->>'expense_cents')::int<>0 then raise exception 'empty totals'; end if;
 perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',2,'attendance_mode','hybrid','days',(select jsonb_agg(jsonb_build_object('weekday',i,'opens_minute',480,'closes_minute',1080)) from generate_series(0,6) i)));
 perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":60,"return_days":15}]}');
 select id into s from public.services where tenant_id=a;
 sale:=public.create_service_sale(staff,a,gen_random_uuid(),null,array[s]);
 if (public.read_finance_month(u,a,mon,0)->>'income_cents')::int<>0 then raise exception 'unpaid sale counted'; end if;
 p:=public.record_manual_payment(staff,a,sale,gen_random_uuid(),'pix',3000);
 e:=public.add_finance_entry(u,a,req,'expense','supplies','Fixture supplies',1000,d);
 if public.add_finance_entry(u,a,req,'expense','supplies','Fixture supplies',1000,d)<>e then raise exception 'duplicate entry'; end if;
 begin perform public.add_finance_entry(u,a,req,'expense','supplies','Fixture supplies',1001,d); raise exception 'changed retry'; exception when invalid_parameter_value then null; end;
 perform public.add_finance_entry(u,a,gen_random_uuid(),'income','other_income','Fixture other',200,d);
 j:=public.read_finance_month(u,a,mon,0);
 if (j->>'income_cents')::int<>3200 or (j->>'expense_cents')::int<>1000 or (j->>'result_cents')::int<>2200 or jsonb_array_length(j->'movements')<>3 then raise exception 'incorrect totals %',j; end if;
 perform public.reverse_manual_payment(u,a,sale,p,gen_random_uuid(),'Fixture reversal');
 rev:=public.reverse_finance_entry(u,a,e,rr,'Fixture correction');
 if public.reverse_finance_entry(u,a,e,rr,'Fixture correction')<>rev then raise exception 'duplicate reversal'; end if;
 begin perform public.reverse_finance_entry(u,a,e,gen_random_uuid(),'Fixture correction'); raise exception 'second reversal'; exception when check_violation then null; end;
 j:=public.read_finance_month(u,a,mon,0);
 if (j->>'income_cents')::int<>200 or (j->>'expense_cents')::int<>0 or (j->>'result_cents')::int<>200 then raise exception 'incorrect reversal totals'; end if;
 begin perform public.add_finance_entry(u,a,gen_random_uuid(),'income','other_income','Fixture future',100,d+1); raise exception 'future accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.read_finance_month(staff,a,mon,0); raise exception 'staff totals'; exception when insufficient_privilege then null; end;
 begin perform public.add_finance_entry(staff,a,gen_random_uuid(),'expense','supplies','Fixture staff',100,d); raise exception 'staff write'; exception when insufficient_privilege then null; end;
 begin perform public.read_finance_month(other,a,mon,0); raise exception 'cross tenant'; exception when insufficient_privilege then null; end;
 if (public.read_finance_month(other,b,mon,0)->>'income_cents')::int<>0 then raise exception 'tenant leakage'; end if;
 begin update public.finance_manual_entries set amount_cents=1 where id=e; raise exception 'mutable ledger'; exception when insufficient_privilege then null; end;
 for i in 1..30 loop perform public.add_finance_entry(u,a,gen_random_uuid(),'expense','other','Fixture pagination',1,d); end loop;
 j:=public.read_finance_month(u,a,mon,0);
 if jsonb_array_length(j->'movements')<>30 or not (j->>'has_more')::boolean or (j->>'expense_cents')::int<>30 then raise exception 'pagination totals'; end if;
 j:=public.read_finance_month(u,a,mon,30);
 if jsonb_array_length(j->'movements')<>5 or (j->>'has_more')::boolean then raise exception 'pagination remainder'; end if;
end$$;
reset role;
set local role authenticated;
do $$begin
 begin perform 1 from public.finance_manual_entries; raise exception 'direct access'; exception when insufficient_privilege then null; end;
 begin perform public.read_finance_month(gen_random_uuid(),gen_random_uuid(),null,0); raise exception 'direct RPC'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS D028 simple finance entries, automatic income, reversal, isolation, pagination' as result;
rollback;
