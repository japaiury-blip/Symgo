-- DEV ONLY; synthetic fixtures and rollback.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e7000000-0000-4000-8000-000000000001','authenticated','authenticated','symgo-d022-a@example.invalid',now()),
('e7000000-0000-4000-8000-000000000002','authenticated','authenticated','symgo-d022-b@example.invalid',now()),
('e7000000-0000-4000-8000-000000000003','authenticated','authenticated','symgo-d022-staff@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e7000000-0000-4000-8000-000000000001','Fixture A','fixture-d022-a','America/Bahia');
select public.bootstrap_merchant('e7000000-0000-4000-8000-000000000002','Fixture B','fixture-d022-b','America/Bahia');
do $$declare
 u uuid:='e7000000-0000-4000-8000-000000000001'; other uuid:='e7000000-0000-4000-8000-000000000002'; staff uuid:='e7000000-0000-4000-8000-000000000003';
 a uuid; b uuid; c1 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); cb uuid:=gen_random_uuid();
 v1 uuid:=gen_random_uuid(); v2 uuid:=gen_random_uuid(); v3 uuid:=gen_random_uuid(); vb uuid:=gen_random_uuid();
 s uuid; s2 uuid; s3 uuid; w uuid; ap uuid; pr jsonb;
 target timestamp:=date_trunc('hour',now() at time zone 'America/Bahia')+interval '1 hour';
 d date:=target::date; m int:=extract(hour from target)::int*60;
begin
 select id into a from public.tenants where slug='fixture-d022-a';
 select id into b from public.tenants where slug='fixture-d022-b';
 insert into public.tenant_memberships(tenant_id,user_id,role,status) values(a,staff,'operator','active');
 perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',1,'attendance_mode','hybrid','days',(select jsonb_agg(jsonb_build_object('weekday',i,'opens_minute',0,'closes_minute',1440)) from generate_series(0,6) i)));
 perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":120,"return_days":15,"attendance_mode":"inherit"},{"name":"Cera","price_cents":3000,"duration_minutes":30,"return_days":30,"attendance_mode":"booking"},{"name":"Aspiração","price_cents":2000,"duration_minutes":15,"return_days":7,"attendance_mode":"queue"}]}');
 if (select attendance_mode from public.tenant_operation_settings where tenant_id=a)<>'hybrid' then raise exception 'mode onboarding failed'; end if;
 select id into s from public.services where tenant_id=a and name='Lavagem';
 select id into s2 from public.services where tenant_id=a and name='Cera';
 select id into s3 from public.services where tenant_id=a and name='Aspiração';
 perform public.register_customer_vehicle(u,a,c1,v1,'Cliente Fixture Alpha','5571999999999','Modelo A','HYB2A01');
 perform public.register_customer_vehicle(u,a,c2,v3,'Cliente Fixture Beta','','Modelo B','HYB2A03');
 perform public.register_customer_vehicle(other,b,cb,vb,'Fixture Outra','','Modelo C','HYB2B01');
 if public.attach_customer_vehicle(staff,a,c1,v2,'Modelo A2','HYB2A02')<>v2 then raise exception 'attach failed'; end if;
 if public.attach_customer_vehicle(staff,a,c1,v2,'Modelo A2','HYB2A02')<>v2 then raise exception 'attach retry failed'; end if;
 begin perform public.attach_customer_vehicle(staff,a,c2,v2,'Modelo A2','HYB2A02'); raise exception 'ownership changed'; exception when invalid_parameter_value then null; end;
 begin perform public.attach_customer_vehicle(staff,a,c2,gen_random_uuid(),'Modelo A2','HYB2A02'); raise exception 'duplicate plate allowed'; exception when unique_violation then null; end;
 begin perform public.attach_customer_vehicle(staff,a,cb,gen_random_uuid(),'Modelo A2','HYB2A04'); raise exception 'cross tenant customer accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.attach_customer_vehicle(other,a,c1,gen_random_uuid(),'Modelo A2','HYB2A04'); raise exception 'cross tenant caller'; exception when insufficient_privilege then null; end;
 if jsonb_array_length(public.search_customers(staff,a,'alpha'))<>1 or jsonb_array_length(public.search_customers(staff,a,'99999999'))<>1 or jsonb_array_length(public.search_customers(staff,a,'HYB2-A02'))<>1 then raise exception 'search failed'; end if;
 if jsonb_array_length(public.search_customers(staff,a,'Outra'))<>0 then raise exception 'search leaked tenant'; end if;
 if jsonb_array_length(public.search_customers(staff,a,'%'))<>0 then raise exception 'wildcard leak'; end if;
 begin perform public.read_customer_profile(other,a,c1); raise exception 'cross tenant profile'; exception when insufficient_privilege then null; end;
 begin perform public.read_customer_profile(staff,a,cb); raise exception 'cross tenant customer profile'; exception when insufficient_privilege then null; end;
 begin perform public.set_service_attendance_mode(staff,a,s,'queue'); raise exception 'staff mode edit'; exception when insufficient_privilege then null; end;
 begin perform public.set_attendance_mode(u,a,'queue'); raise exception 'conflicting global mode'; exception when invalid_parameter_value then null; end;
 begin perform public.receive_walk_in(staff,a,gen_random_uuid(),c1,v1,array[s,s2]); raise exception 'booking service walked in'; exception when invalid_parameter_value then null; end;
 if cardinality(public.read_available_slots(u,a,s3,v3,d))<>0 then raise exception 'queue service slots'; end if;
 begin perform public.create_manual_appointment(u,a,gen_random_uuid(),c2,v3,s3,d,m); raise exception 'queue service booked'; exception when invalid_parameter_value then null; end;
 w:=public.receive_walk_in(staff,a,gen_random_uuid(),c1,v1,array[s]);
 perform public.transition_appointment(staff,a,w,gen_random_uuid(),'received','in_service','');
 if public.has_hybrid_booking_capacity(a,v3,now()+interval '15 min',now()+interval '30 min',1) then raise exception 'active occupancy ignored'; end if;
 if m=any(public.read_available_slots(staff,a,s2,v3,d)) then raise exception 'slot displayed despite occupancy'; end if;
 begin perform public.create_manual_appointment(staff,a,gen_random_uuid(),c2,v3,s2,d,m); raise exception 'reservation ignored live capacity'; exception when check_violation then null; end;
 perform public.transition_appointment(staff,a,w,gen_random_uuid(),'in_service','finishing','');
 perform public.transition_appointment(staff,a,w,gen_random_uuid(),'finishing','ready','');
 if not public.has_hybrid_booking_capacity(a,v3,now()+interval '15 min',now()+interval '30 min',1) then raise exception 'ready did not free capacity'; end if;
 ap:=public.create_manual_appointment(staff,a,gen_random_uuid(),c1,v2,s2,d,m);
 perform public.transition_appointment(staff,a,ap,gen_random_uuid(),'scheduled','received','');
 pr:=public.read_customer_profile(staff,a,c1);
 if jsonb_array_length(pr->'vehicles')<>2 or jsonb_array_length(pr->'history')<>2 then raise exception 'history/vehicles missing or duplicated'; end if;
 if (select count(*) from jsonb_array_elements(pr->'history') x where x->>'id'=ap::text)<>1 then raise exception 'converted booking duplicated'; end if;
 if not exists(select 1 from jsonb_array_elements(pr->'history') x where x->>'id'=w::text and x->>'source'='walk_in' and (x->>'price_cents')::integer=5000) then raise exception 'walkin history incorrect'; end if;
 if public.set_service_attendance_mode(u,a,s2,'inherit')<>'inherit' then raise exception 'service mode edit failed'; end if;
 if public.set_attendance_mode(u,a,'queue')<>'queue' then raise exception 'global mode edit failed'; end if;
end$$;
reset role;
set local role authenticated;
do $$begin
 begin perform public.search_customers(gen_random_uuid(),gen_random_uuid(),''); raise exception 'direct RPC allowed'; exception when insufficient_privilege then null; end;
 begin perform public.attach_customer_vehicle(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'Fake','ABC1D23'); raise exception 'direct attach allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: D022 capacity, modes, CRM and authorization' as result;
rollback;
