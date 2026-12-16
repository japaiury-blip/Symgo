-- First merchant onboarding: trusted server only; no elevated function execution.
create function public.bootstrap_merchant(
  p_user_id uuid, p_name text, p_slug text, p_timezone text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
begin
  if current_user <> 'service_role' or p_user_id is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_name is null or p_name <> btrim(p_name)
     or char_length(p_name) not between 2 and 120
     or p_slug is null or char_length(p_slug) not between 3 and 63
     or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or p_slug in ('app','admin','www','api','auth','support','status','mail','assets','cdn','connect','dashboard')
     or p_timezone is null
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone)
  then
    raise exception 'invalid merchant configuration' using errcode = '22023';
  end if;
  -- Serialize creation per verified user, including concurrent retries.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 601));
  select t.id into v_id
    from public.tenants t
    join public.tenant_memberships m on m.tenant_id = t.id
   where m.user_id = p_user_id and m.role = 'owner' and m.status = 'active'
     and t.status = 'active' and t.slug = p_slug and t.name = p_name
     and t.timezone = p_timezone;
  if found then
    return v_id;
  end if;
  -- Initial self-service creation is one-time. Additional establishments and
  -- previously revoked/suspended members use separately authorized flows.
  if exists (select 1 from public.tenant_memberships where user_id = p_user_id) then
    raise exception 'initial onboarding already used' using errcode = '42501';
  end if;
  insert into public.tenants(name, slug, timezone)
  values (p_name, p_slug, p_timezone) returning id into v_id;
  insert into public.tenant_memberships(tenant_id, user_id, role)
  values (v_id, p_user_id, 'owner');
  insert into public.tenant_onboarding(tenant_id, completed_steps)
  values (v_id, array['business']::text[]);
  return v_id;
end;
$$;
revoke all on function public.bootstrap_merchant(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.bootstrap_merchant(uuid,text,text,text) to service_role;
comment on function public.bootstrap_merchant(uuid,text,text,text) is 'Trusted server only. Caller must verify confirmed non-anonymous Auth user; no client-supplied user id or role. First tenant, owner and progress committed atomically.';
