-- DEV only; all fixtures rolled back.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('ea000000-0000-4000-8000-000000000001','authenticated','authenticated','sale-a@example.invalid',now()),
('ea000000-0000-4000-8000-000000000002','authenticated','authenticated','sale-b@example.invalid',now()),
('ea000000-0000-4000-8000-000000000003','authenticated','authenticated','sale-staff@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('ea000000-0000-4000-8000-000000000001','Fixture Sale','fixture-sale-a','America/Bahia');
select public.bootstrap_merchant('ea000000-0000-4000-8000-000000000002','Fixture Other','fixture-sale-b','America/Bahia');
do $$declare
 u uuid:='ea000000-0000-4000-8000-000000000001'; other uuid:='ea000000-0000-4000-8000-000000000002'; staff uuid:='ea000000-0000-4000-8000-000000000003';
 a uuid; c uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); s uuid; s2 uuid; w uuid; sale uuid; av uuid; p uuid; p2 uuid; rev uuid;
 req uuid:=gen_random_uuid(); payreq uuid:=gen_random_uuid(); revreq uuid:=gen_random_uuid(); j jsonb;
begin
 select id into a from public.tenants where slug='fixture-sale-a';
 insert into public.tenant_memberships(tenant_id,user_id,role,status) values(a,staff,'operator','active');
 perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',2,'attendance_mode','hybrid','days',(select jsonb_agg(jsonb_build_object('weekday',i,'opens_minute',480,'closes_minute',1080)) from generate_series(0,6) i)));
 perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":60,"return_days":15},{"name":"Cera","price_cents":3000,"duration_minutes":30,"return_days":30}]}');
 select id into s from public.services where tenant_id=a and name='Lavagem';
 select id into s2 from public.services where tenant_id=a and name='Cera';
 perform public.register_customer_vehicle(u,a,c,v,'Fixture Customer','','Modelo A','SAL1A01');
 w:=public.receive_walk_in(u,a,gen_random_uuid(),c,v,array[s,s2]);
 begin perform public.create_service_sale(u,a,req,w,null); raise exception 'unfinished order sale allowed'; exception when check_violation then null; end;
 begin perform public.create_service_sale(staff,a,req,null,array[s]); raise exception 'unpermitted operator'; exception when insufficient_privilege then null; end;
 begin perform public.set_payment_permission(staff,a,staff,true); raise exception 'self permission'; exception when insufficient_privilege then null; end;
 perform public.set_payment_permission(u,a,staff,true);
 begin perform public.create_service_sale(other,a,req,null,array[s]); raise exception 'cross tenant sale'; exception when insufficient_privilege then null; end;
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'received','in_service','');
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'in_service','finishing','');
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'finishing','ready','');
 update public.services set price_cents=9999 where tenant_id=a and id=s;
 sale:=public.create_service_sale(staff,a,req,w,null);
 if public.create_service_sale(staff,a,req,w,null)<>sale or public.create_service_sale(u,a,gen_random_uuid(),w,null)<>sale then raise exception 'order duplicated'; end if;
 j:=public.read_service_sale(staff,a,sale,null);
 if (j->>'total_cents')::int<>8000 or (j->>'paid_cents')::int<>0 or jsonb_array_length(j->'items')<>2 then raise exception 'snapshot incorrect'; end if;
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'ready','delivered','');
 if (public.read_service_sale(u,a,sale,null)->>'paid_cents')::int<>0 then raise exception 'delivery charged'; end if;
 p:=public.record_manual_payment(staff,a,sale,payreq,'pix',3000);
 if public.record_manual_payment(staff,a,sale,payreq,'pix',3000)<>p then raise exception 'payment retry duplicated'; end if;
 begin perform public.record_manual_payment(staff,a,sale,payreq,'pix',3100); raise exception 'changed payment request accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.record_manual_payment(staff,a,sale,gen_random_uuid(),'cash',5001); raise exception 'overpayment accepted'; exception when check_violation then null; end;
 p2:=public.record_manual_payment(staff,a,sale,gen_random_uuid(),'card',5000);
 j:=public.read_service_sale(u,a,null,w);
 if (j->>'paid_cents')::int<>8000 or (j->>'balance_cents')::int<>0 then raise exception 'payment totals wrong'; end if;
 begin perform public.void_service_sale(u,a,sale,'Fixture cancel'); raise exception 'paid sale voided'; exception when check_violation then null; end;
 begin perform public.reverse_manual_payment(staff,a,sale,p,revreq,'Fixture reversal'); raise exception 'staff reversed receipt'; exception when insufficient_privilege then null; end;
 rev:=public.reverse_manual_payment(u,a,sale,p,revreq,'Fixture reversal');
 if public.reverse_manual_payment(u,a,sale,p,revreq,'Fixture reversal')<>rev then raise exception 'reversal retry duplicated'; end if;
 begin perform public.reverse_manual_payment(u,a,sale,p,gen_random_uuid(),'Fixture reversal'); raise exception 'duplicate reversal'; exception when check_violation then null; end;
 if (public.read_service_sale(u,a,sale,null)->>'balance_cents')::int<>3000 then raise exception 'reversal wrong'; end if;
 perform public.reverse_manual_payment(u,a,sale,p2,gen_random_uuid(),'Fixture second reversal');
 perform public.void_service_sale(u,a,sale,'Fixture cancel');
 if public.read_service_sale(u,a,sale,null)->>'status'<>'voided' then raise exception 'void failed'; end if;
 begin perform public.record_manual_payment(u,a,sale,gen_random_uuid(),'cash',1); raise exception 'voided sale paid'; exception when check_violation then null; end;
 av:=public.create_service_sale(u,a,gen_random_uuid(),null,array[s,s2]);
 if (public.read_service_sale(u,a,av,null)->>'total_cents')::int<>12999 then raise exception 'standalone price wrong'; end if;
 perform public.set_payment_permission(u,a,staff,false);
 begin perform public.read_service_sale(staff,a,sale,null); raise exception 'revoked permission allowed'; exception when insufficient_privilege then null; end;
 begin perform public.read_service_sale(other,a,sale,null); raise exception 'cross tenant read'; exception when insufficient_privilege then null; end;
 begin update public.manual_payment_entries set amount_cents=1 where id=p; raise exception 'ledger mutable'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
do $$begin
 begin perform 1 from public.sales; raise exception 'direct sales access'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.manual_payment_entries; raise exception 'direct payment access'; exception when insufficient_privilege then null; end;
 begin perform public.read_service_sale(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),null); raise exception 'direct RPC allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: D025 sales, permissions, snapshots, partial payments, idempotency, reversals, void and isolation' as result;
rollback;
