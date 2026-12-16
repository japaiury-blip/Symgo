-- D025: service checkout and immutable manual payment ledger.
-- No payment provider is invoked. All money uses integer BRL cents.
alter table public.tenant_memberships add column can_receive_payments boolean not null default false;

create table public.sales (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete restrict,
 work_order_id uuid,
 request_id uuid not null,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 total_cents bigint not null check(total_cents between 0 and 2147483647),
 currency text not null default 'BRL' check(currency='BRL'),
 status text not null default 'open' check(status in ('open','voided')),
 voided_at timestamptz, voided_by uuid, void_reason text,
 unique(tenant_id,id), unique(tenant_id,request_id), unique(tenant_id,work_order_id),
 foreign key(tenant_id,work_order_id) references public.work_orders(tenant_id,id) on delete restrict,
 foreign key(tenant_id,created_by) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 foreign key(tenant_id,voided_by) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 check((status='voided' and voided_at is not null and voided_by is not null and void_reason is not null and char_length(btrim(void_reason)) between 3 and 240) or (status='open' and voided_at is null and voided_by is null and void_reason is null))
);
create index sales_actor_idx on public.sales(tenant_id,created_by);
create index sales_void_actor_idx on public.sales(tenant_id,voided_by);
create index sales_created_idx on public.sales(tenant_id,created_at);
create table public.sale_items (
 tenant_id uuid not null, sale_id uuid not null, service_id uuid not null,
 name text not null, unit_price_cents integer not null check(unit_price_cents>=0),
 quantity integer not null check(quantity between 1 and 20),
 primary key(tenant_id,sale_id,service_id),
 foreign key(tenant_id,sale_id) references public.sales(tenant_id,id) on delete restrict,
 foreign key(tenant_id,service_id) references public.services(tenant_id,id) on delete restrict
);
create index sale_items_service_idx on public.sale_items(tenant_id,service_id);
create table public.manual_payment_entries (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null, sale_id uuid not null, request_id uuid not null,
 kind text not null check(kind in ('receipt','reversal')),
 method text not null check(method in ('cash','pix','card')),
 amount_cents bigint not null check(amount_cents between 1 and 2147483647),
 actor_user_id uuid not null, occurred_at timestamptz not null default now(),
 reversal_of uuid, reason text,
 unique(tenant_id,sale_id,id), unique(tenant_id,request_id), unique(tenant_id,reversal_of),
 foreign key(tenant_id,sale_id) references public.sales(tenant_id,id) on delete restrict,
 foreign key(tenant_id,actor_user_id) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 foreign key(tenant_id,sale_id,reversal_of) references public.manual_payment_entries(tenant_id,sale_id,id) on delete restrict,
 check((kind='receipt' and reversal_of is null and reason is null) or
 (kind='reversal' and reversal_of is not null and reason is not null and char_length(btrim(reason)) between 3 and 240))
);
create index payment_actor_idx on public.manual_payment_entries(tenant_id,actor_user_id);
create index payment_sale_time_idx on public.manual_payment_entries(tenant_id,sale_id,occurred_at);
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.manual_payment_entries enable row level security;
revoke all on public.sales,public.sale_items,public.manual_payment_entries from public,anon,authenticated,service_role;
grant select,insert on public.sales,public.sale_items,public.manual_payment_entries to service_role;
grant update(status,voided_at,voided_by,void_reason) on public.sales to service_role;

-- Role plus explicit permission; lock shared with operations and permission changes.
create function public.require_sale_access(p_user_id uuid,p_tenant_id uuid,p_owner_only boolean default false)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'service_role' or p_user_id is null then raise exception 'not authorized' using errcode='42501'; end if;
 perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
 where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active'
 and (m.role='owner' or (not p_owner_only and m.can_receive_payments)) for update of t,m;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
end; $$;
create function public.set_payment_permission(p_user_id uuid,p_tenant_id uuid,p_member_id uuid,p_allowed boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_allowed is null then raise exception 'invalid permission' using errcode='22023'; end if;
 update public.tenant_memberships set can_receive_payments=p_allowed where tenant_id=p_tenant_id and user_id=p_member_id and status='active' and role in ('manager','operator');
 if not found then raise exception 'invalid member' using errcode='22023'; end if;
 return p_allowed;
end; $$;

create function public.create_service_sale(p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_work_order_id uuid default null,p_service_ids uuid[] default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_sale public.sales%rowtype; v_id uuid; v_total bigint; v_count integer;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,false);
 if p_request_id is null or (p_work_order_id is not null and p_service_ids is not null) or
 (p_work_order_id is null and (p_service_ids is null or cardinality(p_service_ids) not between 1 and 20 or array_position(p_service_ids,null) is not null or cardinality(p_service_ids)<>(select count(distinct x) from unnest(p_service_ids) x))) then raise exception 'invalid sale selection' using errcode='22023'; end if;
 select * into v_sale from public.sales where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_sale.created_by=p_user_id and v_sale.work_order_id is not distinct from p_work_order_id and
   (p_work_order_id is not null or (select array_agg(service_id order by service_id) from public.sale_items where tenant_id=p_tenant_id and sale_id=v_sale.id)=(select array_agg(x order by x) from unnest(p_service_ids) x)) then return v_sale.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 if p_work_order_id is not null then
  if not exists(select 1 from public.work_orders where tenant_id=p_tenant_id and id=p_work_order_id and operation_status in ('ready','delivered')) then raise exception 'service not completed' using errcode='23514'; end if;
  select * into v_sale from public.sales where tenant_id=p_tenant_id and work_order_id=p_work_order_id;
  if found then return v_sale.id; end if;
  select count(*),sum(price_cents::bigint*quantity) into v_count,v_total from public.work_order_items where tenant_id=p_tenant_id and work_order_id=p_work_order_id;
 else
  select count(*),sum(price_cents::bigint) into v_count,v_total from public.services where tenant_id=p_tenant_id and active and id=any(p_service_ids);
  if v_count<>cardinality(p_service_ids) then raise exception 'invalid service' using errcode='22023'; end if;
 end if;
 if v_count not between 1 and 20 or v_total is null or v_total>2147483647 then raise exception 'invalid total' using errcode='22023'; end if;
 insert into public.sales(tenant_id,work_order_id,request_id,created_by,total_cents) values(p_tenant_id,p_work_order_id,p_request_id,p_user_id,v_total) returning id into v_id;
 if p_work_order_id is not null then
  insert into public.sale_items(tenant_id,sale_id,service_id,name,unit_price_cents,quantity)
  select p_tenant_id,v_id,service_id,service_name,price_cents,quantity from public.work_order_items where tenant_id=p_tenant_id and work_order_id=p_work_order_id;
 else
  insert into public.sale_items(tenant_id,sale_id,service_id,name,unit_price_cents,quantity)
  select p_tenant_id,v_id,id,name,price_cents,1 from public.services where tenant_id=p_tenant_id and id=any(p_service_ids);
 end if;
 return v_id;
end; $$;

create function public.record_manual_payment(p_user_id uuid,p_tenant_id uuid,p_sale_id uuid,p_request_id uuid,p_method text,p_amount_cents bigint)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_sale public.sales%rowtype; v_entry public.manual_payment_entries%rowtype; v_paid bigint; v_id uuid;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,false);
 if p_request_id is null or p_method is null or p_method not in ('cash','pix','card') or p_amount_cents is null or p_amount_cents not between 1 and 2147483647 then raise exception 'invalid payment' using errcode='22023'; end if;
 select * into v_entry from public.manual_payment_entries where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_entry.kind='receipt' and v_entry.actor_user_id=p_user_id and v_entry.sale_id=p_sale_id and v_entry.method=p_method and v_entry.amount_cents=p_amount_cents then return v_entry.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 select * into v_sale from public.sales where tenant_id=p_tenant_id and id=p_sale_id for update;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select coalesce(sum(case when kind='receipt' then amount_cents else -amount_cents end),0) into v_paid from public.manual_payment_entries where tenant_id=p_tenant_id and sale_id=p_sale_id;
 if v_sale.status<>'open' or v_paid+p_amount_cents>v_sale.total_cents then raise exception 'payment exceeds outstanding balance or sale closed' using errcode='23514'; end if;
 insert into public.manual_payment_entries(tenant_id,sale_id,request_id,kind,method,amount_cents,actor_user_id)
 values(p_tenant_id,p_sale_id,p_request_id,'receipt',p_method,p_amount_cents,p_user_id) returning id into v_id;
 return v_id;
end; $$;

create function public.reverse_manual_payment(p_user_id uuid,p_tenant_id uuid,p_sale_id uuid,p_payment_id uuid,p_request_id uuid,p_reason text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_original public.manual_payment_entries%rowtype; v_entry public.manual_payment_entries%rowtype; v_id uuid;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_request_id is null or p_reason is null or char_length(btrim(p_reason)) not between 3 and 240 then raise exception 'invalid reversal' using errcode='22023'; end if;
 select * into v_entry from public.manual_payment_entries where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_entry.kind='reversal' and v_entry.actor_user_id=p_user_id and v_entry.sale_id=p_sale_id and v_entry.reversal_of=p_payment_id and v_entry.reason=btrim(p_reason) then return v_entry.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 perform 1 from public.sales where tenant_id=p_tenant_id and id=p_sale_id and status='open' for update;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select * into v_original from public.manual_payment_entries where tenant_id=p_tenant_id and sale_id=p_sale_id and id=p_payment_id and kind='receipt';
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if exists(select 1 from public.manual_payment_entries where tenant_id=p_tenant_id and reversal_of=p_payment_id) then raise exception 'already reversed' using errcode='23514'; end if;
 insert into public.manual_payment_entries(tenant_id,sale_id,request_id,kind,method,amount_cents,actor_user_id,reversal_of,reason)
 values(p_tenant_id,p_sale_id,p_request_id,'reversal',v_original.method,v_original.amount_cents,p_user_id,v_original.id,btrim(p_reason)) returning id into v_id;
 return v_id;
end; $$;

create function public.void_service_sale(p_user_id uuid,p_tenant_id uuid,p_sale_id uuid,p_reason text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_sale public.sales%rowtype; v_paid bigint;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_reason is null or char_length(btrim(p_reason)) not between 3 and 240 then raise exception 'invalid reason' using errcode='22023'; end if;
 select * into v_sale from public.sales where tenant_id=p_tenant_id and id=p_sale_id for update;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if v_sale.status='voided' then
  if v_sale.voided_by=p_user_id and v_sale.void_reason=btrim(p_reason) then return true; end if;
  raise exception 'sale already voided' using errcode='23514';
 end if;
 select coalesce(sum(case when kind='receipt' then amount_cents else -amount_cents end),0) into v_paid from public.manual_payment_entries where tenant_id=p_tenant_id and sale_id=p_sale_id;
 if v_paid<>0 then raise exception 'reverse payments first' using errcode='23514'; end if;
 update public.sales set status='voided',voided_at=now(),voided_by=p_user_id,void_reason=btrim(p_reason) where tenant_id=p_tenant_id and id=p_sale_id;
 return true;
end; $$;

create function public.read_service_sale(p_user_id uuid,p_tenant_id uuid,p_sale_id uuid default null,p_work_order_id uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_sale public.sales%rowtype; v_paid bigint; v_items jsonb; v_payments jsonb;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,false);
 if num_nonnulls(p_sale_id,p_work_order_id)<>1 then raise exception 'invalid sale reference' using errcode='22023'; end if;
 select * into v_sale from public.sales where tenant_id=p_tenant_id and (id=p_sale_id or work_order_id=p_work_order_id);
 if not found then return null; end if;
 select coalesce(sum(case when kind='receipt' then amount_cents else -amount_cents end),0),
 coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'method',method,'amount_cents',amount_cents,'occurred_at',occurred_at,'reversal_of',reversal_of) order by occurred_at,id),'[]'::jsonb)
 into v_paid,v_payments from public.manual_payment_entries where tenant_id=p_tenant_id and sale_id=v_sale.id;
 select coalesce(jsonb_agg(jsonb_build_object('name',name,'unit_price_cents',unit_price_cents,'quantity',quantity) order by service_id),'[]'::jsonb)
 into v_items from public.sale_items where tenant_id=p_tenant_id and sale_id=v_sale.id;
 return jsonb_build_object('id',v_sale.id,'work_order_id',v_sale.work_order_id,'status',v_sale.status,'currency',v_sale.currency,
 'total_cents',v_sale.total_cents,'paid_cents',v_paid,'balance_cents',case when v_sale.status='voided' then 0 else v_sale.total_cents-v_paid end,
 'items',v_items,'payments',v_payments);
end; $$;

revoke all on function public.require_sale_access(uuid,uuid,boolean),public.set_payment_permission(uuid,uuid,uuid,boolean),public.create_service_sale(uuid,uuid,uuid,uuid,uuid[]),public.record_manual_payment(uuid,uuid,uuid,uuid,text,bigint),public.reverse_manual_payment(uuid,uuid,uuid,uuid,uuid,text),public.void_service_sale(uuid,uuid,uuid,text),public.read_service_sale(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.require_sale_access(uuid,uuid,boolean),public.set_payment_permission(uuid,uuid,uuid,boolean),public.create_service_sale(uuid,uuid,uuid,uuid,uuid[]),public.record_manual_payment(uuid,uuid,uuid,uuid,text,bigint),public.reverse_manual_payment(uuid,uuid,uuid,uuid,uuid,text),public.void_service_sale(uuid,uuid,uuid,text),public.read_service_sale(uuid,uuid,uuid,uuid) to service_role;
