-- Preserve the legacy RPC signatures, but acquire central permission's advisory
-- lock BEFORE the older implementations acquire profile/session row locks.
alter function public.v1_fit_schedule(uuid,uuid,date) rename to v1_fit_schedule_internal;
alter function public.v1_fit_action(uuid,uuid,text) rename to v1_fit_action_internal;
create function public.v1_fit_schedule(p_user uuid,p_routine uuid,p_day date)
returns public.v1_fit_sessions language plpgsql security invoker set search_path=public,pg_temp as $$
declare permission jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,8271));
 select public.platform_fitness_permission(p_user) into permission;
 if coalesce(permission->>'allowed','false')<>'true' or permission->>'ageGroup' not in ('18-64','65+') then raise sqlstate '42501' using message='Platform fitness permission required'; end if;
 return public.v1_fit_schedule_internal(p_user,p_routine,p_day);
end $$;
create function public.v1_fit_action(p_user uuid,p_id uuid,p_action text)
returns public.v1_fit_sessions language plpgsql security invoker set search_path=public,pg_temp as $$
declare permission jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,8271));
 select public.platform_fitness_permission(p_user) into permission;
 if coalesce(permission->>'allowed','false')<>'true' or permission->>'ageGroup' not in ('18-64','65+') then raise sqlstate '42501' using message='Platform fitness permission required'; end if;
 return public.v1_fit_action_internal(p_user,p_id,p_action);
end $$;
revoke all on function public.v1_fit_schedule(uuid,uuid,date),public.v1_fit_action(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.v1_fit_schedule(uuid,uuid,date),public.v1_fit_action(uuid,uuid,text) to service_role;
