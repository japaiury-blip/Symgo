-- Preserve the Supabase event trigger; remove unnecessary client execution grants.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
