-- D024: individual tracking capabilities, no anonymous table access.
create table public.tracking_links (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete restrict,
 appointment_id uuid, work_order_id uuid,
 token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 created_by uuid not null, created_at timestamptz not null default now(),
 expires_at timestamptz not null, revoked_at timestamptz,
 check(num_nonnulls(appointment_id,work_order_id)=1),
 check(expires_at>created_at),
 foreign key(tenant_id,appointment_id) references public.appointments(tenant_id,id) on delete restrict,
 foreign key(tenant_id,work_order_id) references public.work_orders(tenant_id,id) on delete restrict,
 foreign key(tenant_id,created_by) references public.tenant_memberships(tenant_id,user_id) on delete restrict
);
create unique index tracking_one_appointment on public.tracking_links(tenant_id,appointment_id) where appointment_id is not null and revoked_at is null;
create unique index tracking_one_order on public.tracking_links(tenant_id,work_order_id) where work_order_id is not null and revoked_at is null;
create index tracking_appointment_fk on public.tracking_links(tenant_id,appointment_id);
create index tracking_order_fk on public.tracking_links(tenant_id,work_order_id);
create index tracking_actor_fk on public.tracking_links(tenant_id,created_by);
alter table public.tracking_links enable row level security;
revoke all on public.tracking_links from public,anon,authenticated,service_role;
grant select,insert on public.tracking_links to service_role;
grant update(revoked_at) on public.tracking_links to service_role;
-- Service-role only; membership and tenant revalidated in each mutation.
create function public.issue_tracking_link(p_user_id uuid,p_tenant_id uuid,p_subject_id uuid,p_token_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.appointments%rowtype; w public.work_orders%rowtype; v_customer uuid; v_expiry timestamptz; v_phone text; v_state text;
begin
 if current_user<>'service_role' or p_user_id is null or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select * into a from public.appointments where tenant_id=p_tenant_id and id=p_subject_id;
 if a.id is not null then
  v_customer:=a.customer_id; v_state:=a.operation_status;
  v_expiry:=greatest(now()+interval '7 days',a.ends_at+interval '7 days');
 else
  select * into w from public.work_orders where tenant_id=p_tenant_id and id=p_subject_id and source='walk_in';
  if w.id is null then raise exception 'not authorized' using errcode='42501'; end if;
  v_customer:=w.customer_id; v_state:=w.operation_status; v_expiry:=now()+interval '7 days';
 end if;
 if v_state in ('cancelled','delivered') then raise exception 'closed attendance' using errcode='23514'; end if;
 update public.tracking_links set revoked_at=now() where tenant_id=p_tenant_id and revoked_at is null and (appointment_id=p_subject_id or work_order_id=p_subject_id);
 insert into public.tracking_links(tenant_id,appointment_id,work_order_id,token_hash,created_by,expires_at)
 values(p_tenant_id,a.id,w.id,p_token_hash,p_user_id,v_expiry);
 select phone into v_phone from public.customers where tenant_id=p_tenant_id and id=v_customer;
 return jsonb_build_object('expires_at',v_expiry,'phone',v_phone,'state',v_state);
end; $$;
create function public.revoke_tracking_link(p_user_id uuid,p_tenant_id uuid,p_subject_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active' and m.role in ('owner','manager','operator') for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 update public.tracking_links set revoked_at=now() where tenant_id=p_tenant_id and revoked_at is null and (appointment_id=p_subject_id or work_order_id=p_subject_id);
 return true;
end; $$;
create function public.read_tracking_link(p_token_hash text)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare l public.tracking_links%rowtype; a public.appointments%rowtype; w public.work_orders%rowtype; v public.vehicles%rowtype; t public.tenants%rowtype; v_items jsonb; v_state text; v_updated timestamptz; v_customer uuid; v_vehicle uuid;
begin
 if current_user<>'service_role' or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then return null; end if;
 select * into l from public.tracking_links where token_hash=p_token_hash and revoked_at is null and expires_at>now();
 if not found then return null; end if;
 select * into t from public.tenants where id=l.tenant_id and status='active';
 if not found then return null; end if;
 if l.appointment_id is not null then
  select * into a from public.appointments where tenant_id=l.tenant_id and id=l.appointment_id;
  if not found then return null; end if;
  select * into w from public.work_orders where tenant_id=l.tenant_id and appointment_id=a.id;
  v_customer:=a.customer_id; v_vehicle:=a.vehicle_id;
  v_state:=coalesce(w.operation_status,a.operation_status);
  select coalesce(max(occurred_at),a.created_at) into v_updated from public.appointment_events where tenant_id=l.tenant_id and appointment_id=a.id;
  select jsonb_agg(jsonb_build_object('name',service_name,'price_cents',price_cents,'quantity',1) order by service_id) into v_items from public.appointment_items where tenant_id=l.tenant_id and appointment_id=a.id;
 else
  select * into w from public.work_orders where tenant_id=l.tenant_id and id=l.work_order_id;
  if not found then return null; end if;
  v_customer:=w.customer_id; v_vehicle:=w.vehicle_id; v_state:=w.operation_status;
  select coalesce(max(occurred_at),w.created_at) into v_updated from public.work_order_events where tenant_id=l.tenant_id and work_order_id=w.id;
  select jsonb_agg(jsonb_build_object('name',service_name,'price_cents',price_cents,'quantity',quantity) order by service_id) into v_items from public.work_order_items where tenant_id=l.tenant_id and work_order_id=w.id;
 end if;
 select * into v from public.vehicles where tenant_id=l.tenant_id and customer_id=v_customer and id=v_vehicle;
 if not found or v_items is null then return null; end if;
 return jsonb_build_object('business',t.name,'vehicle',v.model,'plate_masked',left(v.plate,3)||'••'||right(v.plate,2),'state',v_state,'updated_at',v_updated,'timezone',t.timezone,'scheduled_at',a.starts_at,'items',v_items);
end; $$;
revoke all on function public.issue_tracking_link(uuid,uuid,uuid,text),public.revoke_tracking_link(uuid,uuid,uuid),public.read_tracking_link(text) from public,anon,authenticated;
grant execute on function public.issue_tracking_link(uuid,uuid,uuid,text),public.revoke_tracking_link(uuid,uuid,uuid),public.read_tracking_link(text) to service_role;
