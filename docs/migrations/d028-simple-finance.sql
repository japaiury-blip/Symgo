-- D028: simple income/expense ledger, no cash register.
create table public.finance_manual_entries (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete restrict,
 request_id uuid not null,
 actor_user_id uuid not null,
 direction text not null check(direction in ('income','expense')),
 category text not null check(category in ('other_income','supplies','supplier','staff','utilities','rent','maintenance','other')),
 description text not null check(char_length(btrim(description)) between 3 and 160),
 amount_cents bigint not null check(amount_cents between 1 and 2147483647),
 entry_day date not null check(entry_day>=date '2000-01-01'),
 created_at timestamptz not null default now(),
 reversal_of uuid,
 unique(tenant_id,id), unique(tenant_id,request_id), unique(tenant_id,reversal_of),
 foreign key(tenant_id,actor_user_id) references public.tenant_memberships(tenant_id,user_id) on delete restrict,
 foreign key(tenant_id,reversal_of) references public.finance_manual_entries(tenant_id,id) on delete restrict,
 check((direction='income' and category='other_income') or (direction='expense' and category<>'other_income'))
);
create index finance_manual_day_idx on public.finance_manual_entries(tenant_id,entry_day,id);
create index finance_manual_actor_idx on public.finance_manual_entries(tenant_id,actor_user_id);
create index payment_tenant_time_idx on public.manual_payment_entries(tenant_id,occurred_at,id);
alter table public.finance_manual_entries enable row level security;
revoke all on public.finance_manual_entries from public,anon,authenticated,service_role;
grant select,insert on public.finance_manual_entries to service_role;

create function public.add_finance_entry(p_user_id uuid,p_tenant_id uuid,p_request_id uuid,p_direction text,p_category text,p_description text,p_amount_cents bigint,p_day date)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_row public.finance_manual_entries%rowtype; v_today date; v_id uuid;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 select (now() at time zone timezone)::date into v_today from public.tenants where id=p_tenant_id;
 if p_request_id is null or p_direction is null or p_category is null or p_description is null or
 char_length(btrim(p_description)) not between 3 and 160 or p_amount_cents is null or p_amount_cents not between 1 and 2147483647
 or p_day is null or p_day not between date '2000-01-01' and v_today then raise exception 'invalid finance entry' using errcode='22023'; end if;
 select * into v_row from public.finance_manual_entries where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_row.actor_user_id=p_user_id and v_row.reversal_of is null and v_row.direction=p_direction and v_row.category=p_category and v_row.description=btrim(p_description) and v_row.amount_cents=p_amount_cents and v_row.entry_day=p_day then return v_row.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 insert into public.finance_manual_entries(tenant_id,request_id,actor_user_id,direction,category,description,amount_cents,entry_day)
 values(p_tenant_id,p_request_id,p_user_id,p_direction,p_category,btrim(p_description),p_amount_cents,p_day) returning id into v_id;
 return v_id;
end; $$;

create function public.reverse_finance_entry(p_user_id uuid,p_tenant_id uuid,p_entry_id uuid,p_request_id uuid,p_reason text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_row public.finance_manual_entries%rowtype; v_original public.finance_manual_entries%rowtype; v_today date; v_id uuid;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 if p_request_id is null or p_reason is null or char_length(btrim(p_reason)) not between 3 and 160 then raise exception 'invalid correction' using errcode='22023'; end if;
 select * into v_row from public.finance_manual_entries where tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
  if v_row.actor_user_id=p_user_id and v_row.reversal_of=p_entry_id and v_row.description=btrim(p_reason) then return v_row.id; end if;
  raise exception 'request mismatch' using errcode='22023';
 end if;
 select * into v_original from public.finance_manual_entries where tenant_id=p_tenant_id and id=p_entry_id and reversal_of is null;
 if not found then raise exception 'not authorized' using errcode='42501'; end if;
 if exists(select 1 from public.finance_manual_entries where tenant_id=p_tenant_id and reversal_of=p_entry_id) then raise exception 'already reversed' using errcode='23514'; end if;
 select (now() at time zone timezone)::date into v_today from public.tenants where id=p_tenant_id;
 insert into public.finance_manual_entries(tenant_id,request_id,actor_user_id,direction,category,description,amount_cents,entry_day,reversal_of)
 values(p_tenant_id,p_request_id,p_user_id,v_original.direction,v_original.category,btrim(p_reason),v_original.amount_cents,v_today,p_entry_id) returning id into v_id;
 return v_id;
end; $$;

create function public.read_finance_month(p_user_id uuid,p_tenant_id uuid,p_month date default null,p_offset integer default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_zone text; v_today date; v_start date; v_end date; v_income bigint; v_expense bigint; v_rows jsonb; v_count bigint;
begin
 perform public.require_sale_access(p_user_id,p_tenant_id,true);
 select timezone into v_zone from public.tenants where id=p_tenant_id;
 v_today:=(now() at time zone v_zone)::date;
 v_start:=coalesce(p_month,date_trunc('month',v_today)::date);
 if v_start<date '2000-01-01' or v_start>v_today or extract(day from v_start)<>1 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'invalid period' using errcode='22023'; end if;
 v_end:=(v_start+interval '1 month')::date;
 with entries as (
 select m.id,'manual'::text as source,m.direction,m.category,m.description,m.entry_day,m.created_at,
 case when m.reversal_of is null then m.amount_cents else -m.amount_cents end as signed_cents,
 m.reversal_of is not null as is_reversal,
 m.reversal_of is null and not exists(select 1 from public.finance_manual_entries x where x.tenant_id=p_tenant_id and x.reversal_of=m.id) as can_reverse,
 null::text as method
 from public.finance_manual_entries m where m.tenant_id=p_tenant_id and m.entry_day>=v_start and m.entry_day<v_end
 union all
 select p.id,'sale','income','sale',case when p.kind='receipt' then 'Recebimento de venda' else 'Estorno de venda' end,
 (p.occurred_at at time zone v_zone)::date,p.occurred_at,
 case when p.kind='receipt' then p.amount_cents else -p.amount_cents end,p.kind='reversal',false,p.method
 from public.manual_payment_entries p where p.tenant_id=p_tenant_id and p.occurred_at>=v_start::timestamp at time zone v_zone and p.occurred_at<v_end::timestamp at time zone v_zone
 ), totals as (
 select coalesce(sum(signed_cents) filter(where direction='income'),0)::bigint income,
 coalesce(sum(signed_cents) filter(where direction='expense'),0)::bigint expense,count(*) as n from entries
 ), page as (
 select * from entries order by entry_day desc,created_at desc,id desc,source desc offset p_offset limit 30
 )
 select t.income,t.expense,t.n,coalesce((select jsonb_agg(to_jsonb(p) order by entry_day desc,created_at desc,id desc,source desc) from page p),'[]'::jsonb)
 into v_income,v_expense,v_count,v_rows from totals t;
 return jsonb_build_object('month',v_start,'today',v_today,'income_cents',v_income,'expense_cents',v_expense,'result_cents',v_income-v_expense,'movements',v_rows,'has_more',v_count>p_offset+30);
end; $$;
revoke all on function public.add_finance_entry(uuid,uuid,uuid,text,text,text,bigint,date),public.reverse_finance_entry(uuid,uuid,uuid,uuid,text),public.read_finance_month(uuid,uuid,date,integer) from public,anon,authenticated;
grant execute on function public.add_finance_entry(uuid,uuid,uuid,text,text,text,bigint,date),public.reverse_finance_entry(uuid,uuid,uuid,uuid,text),public.read_finance_month(uuid,uuid,date,integer) to service_role;

-- Canonical applied migration: supabase/migrations/20261216160114_simple_finance_entries.sql. Do not reapply this draft.
