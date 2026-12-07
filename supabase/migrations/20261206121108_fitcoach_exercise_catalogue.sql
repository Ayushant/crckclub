-- Versioned source exercise records; importing never approves an exercise or a
-- programme. Drafts are visible only to trusted editorial server tooling.
create table public.v2_fit_exercises (
 id text not null check(id ~ '^[a-z0-9-]{3,80}$'),
 catalogue_version text not null check(length(catalogue_version) between 1 and 60),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 scope_constraints jsonb not null default '{}'::jsonb,
 content_hash text not null,
 status text not null default 'draft' check(status in ('draft','published','retired')),
 reviewer_id uuid references public.v2_fit_reviewers(id),review_reference text,rights_reference text,
 reviewed_at timestamptz,published_at timestamptz,imported_at timestamptz not null default now(),
 primary key(id,catalogue_version),
 check(status<>'published' or (reviewer_id is not null and review_reference is not null and rights_reference is not null and reviewed_at is not null and published_at is not null))
);
alter table public.v2_fit_exercises enable row level security;
revoke all on public.v2_fit_exercises from anon,authenticated;
grant all on public.v2_fit_exercises to service_role;
create index v2_fit_exercise_review on public.v2_fit_exercises(status,catalogue_version);
create function public.v2_fit_import_exercises(p_version text,p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare item jsonb; changed integer:=0; affected integer; constraints jsonb;
begin
 if coalesce(length(p_version),0) not between 1 and 60 or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>1000 then raise exception 'Invalid exercise import'; end if;
 for item in select value from jsonb_array_elements(p_rows) loop
  if item->>'reviewStatus' is distinct from 'draft' or item->'review' is distinct from 'null'::jsonb or item->'demonstrationUrl' is distinct from 'null'::jsonb or jsonb_typeof(item->'ageGroups')<>'array' or jsonb_typeof(item->'instructions')<>'array' then raise exception 'Import only complete, unapproved draft records'; end if;
  constraints:=case when item->'ageGroups' ? 'under5' then '{"minimumAge":3,"maximumAge":4,"independentWalking":true,"caregiverActive":true}'::jsonb else '{}'::jsonb end;
  insert into public.v2_fit_exercises(id,catalogue_version,payload,scope_constraints,content_hash)
  values(item->>'id',p_version,item,constraints,encode(sha256(convert_to(item::text,'UTF8')),'hex'))
  on conflict(id,catalogue_version) do update set payload=excluded.payload,scope_constraints=excluded.scope_constraints,content_hash=excluded.content_hash
   where v2_fit_exercises.status='draft' and v2_fit_exercises.payload is distinct from excluded.payload;
  get diagnostics affected=row_count;changed:=changed+affected;
 end loop;
 return jsonb_build_object('records',jsonb_array_length(p_rows),'changed',changed,'version',p_version,'published',false);
end $$;
revoke all on function public.v2_fit_import_exercises(text,jsonb) from public,anon,authenticated;
grant execute on function public.v2_fit_import_exercises(text,jsonb) to service_role;

-- Referencing a source item does not approve that exercise, its age scope, or
-- every possible generated combination. Both levels of review are required.
create function public.v2_fit_source_review_guard() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare week jsonb; slot jsonb; variant jsonb; exercise jsonb; source public.v2_fit_exercises%rowtype;
begin
 if new.status='published' then
  for week in select value from jsonb_array_elements(new.program->'weeks') loop
   for slot in select value from jsonb_array_elements(week->'workouts') loop
    for variant in select value from jsonb_array_elements(slot->'variants') loop
     for exercise in select value from jsonb_array_elements(variant->'exercises') loop
      if exercise ? 'catalogueId' then
       select e.* into source from public.v2_fit_exercises e join public.v2_fit_reviewers r on r.id=e.reviewer_id and r.active
        where e.id=exercise->>'catalogueId' and e.catalogue_version=exercise->>'catalogueVersion' and e.status='published';
       if not found or not (source.payload->'ageGroups' ? new.age_group) or not(new.locations<@array(select jsonb_array_elements_text(source.payload->'locations'))) or not(array(select jsonb_array_elements_text(source.payload->'equipment'))<@new.equipment) then raise exception 'Reviewed source exercise version and compatible programme scope required'; end if;
      end if;
     end loop;
    end loop;
   end loop;
  end loop;
 end if;
 return new;
end $$;
revoke all on function public.v2_fit_source_review_guard() from public,anon,authenticated;
grant execute on function public.v2_fit_source_review_guard() to service_role;
create trigger v2_fit_source_review_guard before insert or update on public.v2_fit_library for each row execute function public.v2_fit_source_review_guard();

create or replace function public.platform_fitness_operation(p_user uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare permission jsonb; workout jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,8271));
 select public.platform_fitness_permission(p_user) into permission;
 if coalesce(permission->>'allowed','false')<>'true' then raise sqlstate '42501' using message='Platform fitness permission required'; end if;
 if p_action='plan' and p_data->>'ageGroup' is distinct from permission->>'ageGroup' then raise exception 'Account age needs a platform correction. Device-only planning remains available.'; end if;
 if p_action='start' then select w.variants->w.variant into workout from public.v2_fit_workouts w where w.id=(p_data->>'workoutId')::uuid and w.user_id=p_user;
 elsif p_action='resume' then select s.workout into workout from public.v2_fit_sessions s where s.id=(p_data->>'id')::uuid and s.user_id=p_user; end if;
 if p_action in ('start','resume') and jsonb_array_length(coalesce(workout->'setupRequirements','[]'::jsonb))>0 and coalesce(p_data->>'setupConfirmed','false')<>'true' then raise exception 'Confirm the required activity setup and supervision before training.'; end if;
 return public.v2_fit_operation(p_user,p_action,p_data);
end $$;
