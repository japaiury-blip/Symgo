-- D029: inventory foundation. Integer base units: unit, milliliter, gram.
create table public.stock_items (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete restrict,
 request_id uuid not null,
 created_by uuid not null,
 name text not null check(char_length(btrim(name)) between 2 and 100),
 purpose text not null check(purpose in ('resale','supply')),
 unit text not null check(unit in ('unit','ml','g')),
 sale_price_cents integer check(sale_price_cents>=0),
 minimum_qty bigint not null check(minimum_qty between 0 and 1000000000),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,request_id),
 foreign key(tenant_id,created_by) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 check((purpose='resale' and unit='unit' and sale_price_cents is not null) or (purpose='supply' and sale_price_cents is null))
);
create unique index stock_item_name_idx on public.stock_items(tenant_id,lower(btrim(name)),purpose);
create index stock_item_actor_idx on public.stock_items(tenant_id,created_by);
create table public.stock_movements (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 item_id uuid not null,
 request_id uuid not null,
 actor_user_id uuid not null,
 delta_qty bigint not null check(delta_qty between -1000000000 and 1000000000 and delta_qty<>0),
 reason text not null check(char_length(btrim(reason)) between 3 and 160),
 created_at timestamptz not null default now(),
 unique(tenant_id,request_id),
 foreign key(tenant_id,item_id) references public.stock_items(tenant_id,id) on delete restrict,
 foreign key(tenant_id,actor_user_id) references public.tenant_memberships(tenant_id,user_id) on delete restrict
);
create index stock_movement_item_idx on public.stock_movements(tenant_id,item_id,created_at,id);
create index stock_movement_actor_idx on public.stock_movements(tenant_id,actor_user_id);
alter table public.stock_items enable row level security;
alter table public.stock_movements enable row level security;
revoke all on public.stock_items,public.stock_movements from public,anon,authenticated,service_role;
grant select,insert on public.stock_items,public.stock_movements to service_role;

create function public.create_stock_item(p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_name text,p_purpose text,p_unit text,p_minimum_qty bigint,p_sale_price_cents integer default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_item public.stock_items%rowtype; v_id uuid;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_request_id is null or p_name is null or p_purpose is null or p_unit is null or p_minimum_qty is null then raise exception 'invalid stock item' using errcode='22023'; end if;
 select * into v_item from public.stock_items where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_item.created_by=p_user_id and v_item.name=btrim(p_name) and v_item.purpose=p_purpose and v_item.unit=p_unit and v_item.minimum_qty=p_minimum_qty and v_item.sale_price_cents is not distinct from p_sale_price_cents then return v_item.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 insert into public.stock_items(tenant_id,request_id,created_by,name,purpose,unit,minimum_qty,sale_price_cents)
 values(p_tenant_id,p_request_id,p_user_id,btrim(p_name),p_purpose,p_unit,p_minimum_qty,p_sale_price_cents) returning id into v_id;
 return v_id;
end; $$;
create function public.move_stock_item(p_user_id uuid,p_tenant_id uuid,p_item_id uuid,p_request_id uuid,p_delta_qty bigint,p_reason text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_existing public.stock_movements%rowtype; v_balance bigint; v_id uuid;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_request_id is null or p_delta_qty is null or p_delta_qty=0 or p_delta_qty not between -1000000000 and 1000000000 or p_reason is null or char_length(btrim(p_reason)) not between 3 and 160 then raise exception 'invalid movement' using errcode='22023'; end if;
 select * into v_existing from public.stock_movements where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_existing.actor_user_id=p_user_id and v_existing.item_id=p_item_id and v_existing.delta_qty=p_delta_qty and v_existing.reason=btrim(p_reason) then return v_existing.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 -- require_sale_access holds the tenant lock, serializing all stock writes.
 perform 1 from public.stock_items where tenant_id=p_tenant_id and id=p_item_id and active;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 select coalesce(sum(delta_qty),0)::bigint into v_balance from public.stock_movements where tenant_id=p_tenant_id and item_id=p_item_id;
 if v_balance+p_delta_qty not between 0 and 1000000000 then raise exception 'stock outside allowed balance' using errcode='23514'; end if;
 insert into public.stock_movements(tenant_id,item_id,request_id,actor_user_id,delta_qty,reason)
 values(p_tenant_id,p_item_id,p_request_id,p_user_id,p_delta_qty,btrim(p_reason)) returning id into v_id;
 return v_id;
end; $$;
create function public.read_stock_items(p_user_id uuid,p_tenant_id uuid,p_offset integer default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_result jsonb;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_offset is null or p_offset not between 0 and 100000 then raise exception 'invalid offset' using errcode='22023'; end if;
 with page as (
 select i.id,i.name,i.purpose,i.unit,i.minimum_qty,i.sale_price_cents,
 coalesce((select sum(m.delta_qty) from public.stock_movements m where m.tenant_id=i.tenant_id and m.item_id=i.id),0)::bigint as quantity
 from public.stock_items i where i.tenant_id=p_tenant_id and i.active order by i.name,i.id offset p_offset limit 31
 ), limited as (select *,quantity<=minimum_qty as low_stock from page order by name,id limit 30)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(l) order by name,id) from limited l),'[]'::jsonb),'has_more',(select count(*)>30 from page)) into v_result;
 return v_result;
end; $$;
create function public.read_stock_movements(p_user_id uuid,p_tenant_id uuid,p_item_id uuid,p_offset integer default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_result jsonb;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_offset is null or p_offset not between 0 and 100000 then raise exception 'invalid offset' using errcode='22023'; end if;
 if not exists(select 1 from public.stock_items where tenant_id=p_tenant_id and id=p_item_id) then raise exception 'not authorized' using errcode='42501'; end if;
 with page as (select id,delta_qty,reason,created_at from public.stock_movements where tenant_id=p_tenant_id and item_id=p_item_id order by created_at desc,id desc offset p_offset limit 31),
 limited as (select * from page order by created_at desc,id desc limit 30)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(l) order by created_at desc,id desc) from limited l),'[]'::jsonb),'has_more',(select count(*)>30 from page)) into v_result;
 return v_result;
end; $$;
revoke all on function public.create_stock_item(uuid,uuid,uuid,text,text,text,bigint,integer),public.move_stock_item(uuid,uuid,uuid,uuid,bigint,text),public.read_stock_items(uuid,uuid,integer),public.read_stock_movements(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.create_stock_item(uuid,uuid,uuid,text,text,text,bigint,integer),public.move_stock_item(uuid,uuid,uuid,uuid,bigint,text),public.read_stock_items(uuid,uuid,integer),public.read_stock_movements(uuid,uuid,uuid,integer) to service_role;
create index payment_reversal_fk_idx on public.manual_payment_entries(tenant_id,sale_id,reversal_of);

-- Canonical applied migration: supabase/migrations/20261216160616_simple_stock_foundation.sql. Do not reapply this draft.
