-- DEV only; no permanent fixture data.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('ef000000-0000-4000-8000-000000000001','authenticated','authenticated','stock-a@example.invalid',now()),
('ef000000-0000-4000-8000-000000000002','authenticated','authenticated','stock-b@example.invalid',now()),
('ef000000-0000-4000-8000-000000000003','authenticated','authenticated','stock-staff@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('ef000000-0000-4000-8000-000000000001','Fixture Stock','fixture-stock-a','America/Bahia');
select public.bootstrap_merchant('ef000000-0000-4000-8000-000000000002','Fixture Other','fixture-stock-b','America/Bahia');
do $$declare
 u uuid:='ef000000-0000-4000-8000-000000000001'; other uuid:='ef000000-0000-4000-8000-000000000002'; staff uuid:='ef000000-0000-4000-8000-000000000003';
 a uuid; b uuid; i uuid; s uuid; m uuid; req uuid:=gen_random_uuid(); mr uuid:=gen_random_uuid(); j jsonb;
begin
 select id into a from public.tenants where slug='fixture-stock-a';
 select id into b from public.tenants where slug='fixture-stock-b';
 insert into public.tenant_memberships(tenant_id,user_id,role,status) values(a,staff,'operator','active');
 perform public.set_payment_permission(u,a,staff,true);
 i:=public.create_stock_item(u,a,req,'A Revenda','resale','unit',2,2500);
 if public.create_stock_item(u,a,req,'A Revenda','resale','unit',2,2500)<>i then raise exception 'duplicate item'; end if;
 begin perform public.create_stock_item(u,a,req,'Different','resale','unit',2,2500); raise exception 'changed retry'; exception when invalid_parameter_value then null; end;
 begin perform public.create_stock_item(u,a,gen_random_uuid(),'a revenda','resale','unit',2,2500); raise exception 'duplicate name'; exception when unique_violation then null; end;
 s:=public.create_stock_item(u,a,gen_random_uuid(),'B Shampoo','supply','ml',1000,null);
 begin perform public.create_stock_item(u,a,gen_random_uuid(),'Invalid','supply','ml',0,100); raise exception 'supply price accepted'; exception when check_violation then null; end;
 m:=public.move_stock_item(u,a,i,mr,10,'Initial stock');
 if public.move_stock_item(u,a,i,mr,10,'Initial stock')<>m then raise exception 'duplicate movement'; end if;
 begin perform public.move_stock_item(u,a,i,mr,11,'Initial stock'); raise exception 'changed movement'; exception when invalid_parameter_value then null; end;
 perform public.move_stock_item(u,a,i,gen_random_uuid(),-8,'Manual sale exit');
 perform public.move_stock_item(u,a,s,gen_random_uuid(),5000,'Supply purchase');
 perform public.move_stock_item(u,a,s,gen_random_uuid(),-750,'Service consumption');
 j:=public.read_stock_items(u,a,0);
 if (j->'items'->0->>'quantity')::int<>2 or not (j->'items'->0->>'low_stock')::boolean or (j->'items'->1->>'quantity')::int<>4250 then raise exception 'incorrect stock or threshold %',j; end if;
 begin perform public.move_stock_item(u,a,i,gen_random_uuid(),-3,'Negative stock'); raise exception 'negative stock accepted'; exception when check_violation then null; end;
 if jsonb_array_length(public.read_stock_movements(u,a,i,0)->'items')<>2 then raise exception 'incorrect history'; end if;
 begin perform public.read_stock_items(staff,a,0); raise exception 'staff read'; exception when insufficient_privilege then null; end;
 begin perform public.move_stock_item(other,a,i,gen_random_uuid(),1,'Cross tenant'); raise exception 'cross tenant'; exception when insufficient_privilege then null; end;
 begin perform public.move_stock_item(other,b,i,gen_random_uuid(),1,'Cross item'); raise exception 'cross item'; exception when insufficient_privilege then null; end;
 if jsonb_array_length(public.read_stock_items(other,b,0)->'items')<>0 then raise exception 'tenant leakage'; end if;
 begin update public.stock_movements set delta_qty=1 where id=m; raise exception 'mutable ledger'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role authenticated;
do $$begin
 begin perform 1 from public.stock_items; raise exception 'direct item read'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.stock_movements; raise exception 'direct ledger read'; exception when insufficient_privilege then null; end;
 begin perform public.read_stock_items(gen_random_uuid(),gen_random_uuid(),0); raise exception 'direct RPC'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS D029 stock, quantities, threshold, idempotency, access and immutable movements' as result;
rollback;
