-- Source withdrawal must also stop selection/start/resume of a programme that
-- references it. A reviewed legacy programme without catalogue references keeps
-- its existing independent programme review requirements.
create function public.v2_fit_sources_available(p_program jsonb) returns boolean
language sql stable security invoker set search_path=public,pg_temp as $$
 select not exists (
  select 1 from jsonb_path_query(p_program,'$.weeks[*].workouts[*].variants[*].exercises[*]') item
  where item ? 'catalogueId' and not exists (
   select 1 from public.v2_fit_exercises e join public.v2_fit_reviewers r on r.id=e.reviewer_id and r.active
   where e.id=item->>'catalogueId' and e.catalogue_version=item->>'catalogueVersion' and e.status='published'
  )
 );
$$;
revoke all on function public.v2_fit_sources_available(jsonb) from public,anon,authenticated;
grant execute on function public.v2_fit_sources_available(jsonb) to service_role;
do $$ declare definition text; begin
 definition:=pg_get_functiondef('public.v2_fit_operation(uuid,text,jsonb)'::regprocedure);
 if position('v2_fit_sources_available' in definition)>0 then raise exception 'Source guard already installed'; end if;
 if position('l.status=''published'' and' in definition)=0 then raise exception 'Expected reviewed planner boundary missing'; end if;
 definition:=replace(definition,'l.status=''published'' and','l.status=''published'' and public.v2_fit_sources_available(l.program) and');
 execute definition;
end $$;
create function public.v2_fit_source_immutable() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 if old.status in ('published','retired') and (new.payload is distinct from old.payload or new.catalogue_version is distinct from old.catalogue_version or new.id is distinct from old.id or new.scope_constraints is distinct from old.scope_constraints) then raise exception 'Reviewed source versions are immutable; create a new draft version'; end if;
 return new;
end $$;
revoke all on function public.v2_fit_source_immutable() from public,anon,authenticated;
create trigger v2_fit_source_immutable before update on public.v2_fit_exercises for each row execute function public.v2_fit_source_immutable();
