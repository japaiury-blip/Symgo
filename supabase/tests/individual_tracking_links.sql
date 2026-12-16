-- DEV only; fixtures rolled back.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('e9000000-0000-4000-8000-000000000001','authenticated','authenticated','tracking-a@example.invalid',now()),
('e9000000-0000-4000-8000-000000000002','authenticated','authenticated','tracking-b@example.invalid',now());
set local role service_role;
select public.bootstrap_merchant('e9000000-0000-4000-8000-000000000001','Fixture Track','fixture-track-a','America/Bahia');
select public.bootstrap_merchant('e9000000-0000-4000-8000-000000000002','Fixture Other','fixture-track-b','America/Bahia');
do $$declare
 u uuid:='e9000000-0000-4000-8000-000000000001'; other uuid:='e9000000-0000-4000-8000-000000000002';
 a uuid; c uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); v2 uuid:=gen_random_uuid(); s uuid; ap uuid; w uuid; j jsonb;
 h text:=repeat('a',64); h2 text:=repeat('b',64); h3 text:=repeat('c',64); d date:=(now() at time zone 'America/Bahia')::date+1;
begin
 select id into a from public.tenants where slug='fixture-track-a';
 perform public.save_initial_operation(u,a,'hours',jsonb_build_object('capacity',2,'attendance_mode','hybrid','days',jsonb_build_array(jsonb_build_object('weekday',extract(dow from d)::int,'opens_minute',480,'closes_minute',1080))));
 perform public.save_initial_operation(u,a,'services','{"services":[{"name":"Lavagem","price_cents":5000,"duration_minutes":60,"return_days":15}]}');
 select id into s from public.services where tenant_id=a;
 perform public.register_customer_vehicle(u,a,c,v,'Fixture Secret','5571999999999','Modelo A','TRK1A01');
 perform public.attach_customer_vehicle(u,a,c,v2,'Modelo B','TRK1A02');
 ap:=public.create_manual_appointment(u,a,gen_random_uuid(),c,v,s,d,480);
 w:=public.receive_walk_in(u,a,gen_random_uuid(),c,v2,array[s]);
 begin perform public.issue_tracking_link(other,a,ap,h); raise exception 'cross tenant issue'; exception when insufficient_privilege then null; end;
 if public.read_tracking_link(h) is not null then raise exception 'unknown token'; end if;
 j:=public.issue_tracking_link(u,a,ap,h);
 if j->>'phone'<>'5571999999999' then raise exception 'staff phone unavailable'; end if;
 j:=public.read_tracking_link(h);
 if j->>'state'<>'scheduled' or j->>'plate_masked'<>'TRK••01' or j->>'vehicle'<>'Modelo A' or jsonb_array_length(j->'items')<>1 then raise exception 'projection wrong'; end if;
 if j ?| array['id','tenant_id','customer','phone','reason','token_hash','actor_user_id'] or j::text like '%Fixture Secret%' or j::text like '%5571999999999%' or j::text like '%TRK1A01%' then raise exception 'private data leaked'; end if;
 perform public.transition_appointment(u,a,ap,gen_random_uuid(),'scheduled','received','');
 if public.read_tracking_link(h)->>'state'<>'received' then raise exception 'conversion broke link'; end if;
 perform public.issue_tracking_link(u,a,ap,h2);
 if public.read_tracking_link(h) is not null or public.read_tracking_link(h2)->>'state'<>'received' then raise exception 'rotation failed'; end if;
 perform public.issue_tracking_link(u,a,w,h3);
 if public.read_tracking_link(h3)->>'vehicle'<>'Modelo B' then raise exception 'walk in link wrong'; end if;
 perform public.transition_appointment(u,a,w,gen_random_uuid(),'received','cancelled','Fixture private reason');
 if public.read_tracking_link(h3)->>'state'<>'cancelled' or public.read_tracking_link(h3)::text like '%Fixture private reason%' then raise exception 'cancel projection wrong'; end if;
 perform public.revoke_tracking_link(u,a,ap);
 if public.read_tracking_link(h2) is not null or public.read_tracking_link(h3) is null then raise exception 'revoke scope wrong'; end if;
end$$;
reset role;
-- Expire one synthetic link using the migration owner; application role cannot edit expiry.
update public.tracking_links set created_at=now()-interval '8 days',expires_at=now()-interval '1 day' where token_hash=repeat('c',64);
set local role service_role;
do $$begin
 if public.read_tracking_link(repeat('c',64)) is not null then raise exception 'expired link accessible'; end if;
end$$;
reset role;
set local role authenticated;
do $$begin
 begin perform 1 from public.tracking_links; raise exception 'table accessible'; exception when insufficient_privilege then null; end;
 begin perform public.read_tracking_link(repeat('a',64)); raise exception 'direct RPC accessible'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role anon;
do $$begin
 begin perform public.read_tracking_link(repeat('a',64)); raise exception 'anon RPC accessible'; exception when insufficient_privilege then null; end;
end$$;
reset role;
select 'PASS: tracking projection, conversion, rotation, revocation and access restrictions' as result;
rollback;
