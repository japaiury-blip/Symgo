CREATE OR REPLACE FUNCTION public.save_initial_connect(p_user_id uuid, p_tenant_id uuid, p_bio text, p_theme text, p_show_services boolean, p_show_hours boolean, p_whatsapp text, p_address text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_steps text[];
begin
  if current_user <> 'service_role' or p_user_id is null then
    raise exception 'not authorized' using errcode='42501';
  end if;
  perform 1 from public.tenants t join public.tenant_memberships m on m.tenant_id=t.id
  where t.id=p_tenant_id and t.status='active' and m.user_id=p_user_id and m.status='active'
    and m.role in ('owner','manager') for update of t,m;
  if not found then raise exception 'not authorized' using errcode='42501'; end if;
  select completed_steps into v_steps from public.tenant_onboarding where tenant_id=p_tenant_id for update;
  if not found or not ('services'=any(v_steps)) then
    raise exception 'invalid step' using errcode='22023';
  end if;
  if 'connect'=any(v_steps) then return true; end if;
  insert into public.connect_profiles(tenant_id,bio,theme,show_services,show_hours,whatsapp,address)
  values(p_tenant_id,p_bio,p_theme,p_show_services,p_show_hours,nullif(p_whatsapp,''),nullif(p_address,''));
  update public.tenant_onboarding set completed_steps=array_append(v_steps,'connect'),updated_at=now()
  where tenant_id=p_tenant_id;
  return true;
end; $function$
