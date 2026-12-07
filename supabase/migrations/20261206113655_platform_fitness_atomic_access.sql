-- Account operations and withdrawal serialize on the SAME per-account lock.
-- The API also checks permission before parsing personal input; this closes the
-- check/use window between that initial check and the actual database operation.
create function public.platform_fitness_operation(p_user uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare permission jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,8271));
 select public.platform_fitness_permission(p_user) into permission;
 if coalesce(permission->>'allowed','false')<>'true' then raise sqlstate '42501' using message='Platform fitness permission required'; end if;
 if p_action='plan' and p_data->>'ageGroup' is distinct from permission->>'ageGroup' then raise exception 'Account age needs a platform correction. Device-only planning remains available.'; end if;
 return public.v2_fit_operation(p_user,p_action,p_data);
end $$;
revoke all on function public.platform_fitness_operation(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.platform_fitness_operation(uuid,text,jsonb) to service_role;

-- Old API paths are not an alternative around central permission or recovery.
create function public.platform_legacy_fit_permission()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare permission jsonb;
begin
 if new.status in ('scheduled','running','paused') then
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,8271));
  select public.platform_fitness_permission(new.user_id) into permission;
  if coalesce(permission->>'allowed','false')<>'true' or permission->>'ageGroup' not in ('18-64','65+') then raise sqlstate '42501' using message='Platform fitness permission required'; end if;
 end if;
 return new;
end $$;
revoke all on function public.platform_legacy_fit_permission() from public,anon,authenticated;
grant execute on function public.platform_legacy_fit_permission() to service_role;
create trigger platform_legacy_fit_permission before insert or update on public.v1_fit_sessions for each row execute function public.platform_legacy_fit_permission();
