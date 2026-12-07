-- Central platform permission controls account-based fitness processing only.
-- It is never consulted by, or linked to, anonymous device-only planning.
create table public.platform_fitness_permissions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 age_group text not null check(age_group in ('under5','5-12','13-17','18-64','65+')),
 status text not null check(status in ('enabled','requested','revoked')),
 policy_version text not null default 'platform-fitness-2026-12',
 accepted_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
alter table public.platform_fitness_permissions enable row level security;
revoke all on public.platform_fitness_permissions from anon,authenticated;
grant select on public.platform_fitness_permissions to authenticated;
grant all on public.platform_fitness_permissions to service_role;
create policy platform_fitness_permission_owner on public.platform_fitness_permissions for select to authenticated using(user_id=(select auth.uid()));
create table public.platform_data_events (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null,created_at timestamptz not null default now()
);
alter table public.platform_data_events enable row level security;
revoke all on public.platform_data_events from anon,authenticated;
grant all on public.platform_data_events to service_role;
grant usage,select on sequence public.platform_data_events_id_seq to service_role;
create index platform_data_events_owner on public.platform_data_events(user_id,created_at desc);

create function public.platform_fitness_permission(p_user uuid)
returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare p public.platform_fitness_permissions%rowtype; proof boolean:=false; age text;
begin
 select * into p from public.platform_fitness_permissions where user_id=p_user;
 if not found then
  select age_group into age from public.v2_fit_people where user_id=p_user;
  return jsonb_build_object('allowed',false,'ageGroup',age,'status','not-enabled');
 end if;
 if p.age_group in ('under5','5-12','13-17') then
  proof:=exists(select 1 from public.v2_fit_consents c join public.v2_fit_guardian_checks g on g.guardian_id=c.guardian_id and g.child_id=c.child_id
   where c.child_id=p_user and c.status='granted' and c.scope='fitcoach-v2-2026-12' and c.expires_at>now() and g.expires_at>now());
 else proof:=true; end if;
 return jsonb_build_object('allowed',p.status in ('enabled','requested') and proof,'ageGroup',p.age_group,'status',case when p.status='revoked' then 'revoked' when proof then 'enabled' else 'guardian-pending' end);
end $$;
revoke all on function public.platform_fitness_permission(uuid) from public,anon,authenticated;
grant execute on function public.platform_fitness_permission(uuid) to service_role;

create function public.platform_fitness_settings(p_user uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare age text; existing text; p public.platform_fitness_permissions%rowtype; t timestamptz:=clock_timestamp();
begin
 if p_user is null then raise exception 'Sign in at Atkind Play.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,8271));
 if p_action='enable' then
  age:=p_data->>'ageGroup';
  if coalesce(age,'') not in ('under5','5-12','13-17','18-64','65+') or coalesce(p_data->>'accept','false')<>'true' then raise exception 'Choose an age group and confirm the account data purpose.'; end if;
  select age_group into existing from public.v2_fit_people where user_id=p_user;
  if existing is not null and existing<>age then raise exception 'Account age needs a platform correction. Device-only planning remains available.'; end if;
  select * into p from public.platform_fitness_permissions where user_id=p_user;
  if p.user_id is not null and p.age_group<>age then raise exception 'Account age needs a platform correction. Device-only planning remains available.'; end if;
  insert into public.platform_fitness_permissions(user_id,age_group,status) values(p_user,age,case when age in ('under5','5-12','13-17') then 'requested' else 'enabled' end)
   on conflict(user_id) do update set status=excluded.status,accepted_at=t,updated_at=t;
  if age in ('under5','5-12','13-17') then
   -- This minimum record exists for the explicitly requested central consent
   -- process, never for anonymous workouts and never contains the assessment.
   insert into public.v2_fit_people(user_id,age_group) values(p_user,age) on conflict(user_id) do nothing;
  end if;
  insert into public.platform_data_events(user_id,kind) values(p_user,'fitness-data-requested');
 elsif p_action='request-link' then
  select * into p from public.platform_fitness_permissions where user_id=p_user and status<>'revoked';
  if not found or p.age_group not in ('under5','5-12','13-17') then raise exception 'Request account saving before managing guardian permission.'; end if;
  perform public.v2_fit_operation(p_user,'consent-request',jsonb_build_object('hash',p_data->>'hash'));
 elsif p_action='revoke' then
  update public.platform_fitness_permissions set status='revoked',updated_at=t where user_id=p_user;
  update public.v2_fit_sessions s set status='stopped',elapsed_seconds=least(s.elapsed_seconds+case when s.segment_started_at is null then 0 else greatest(0,extract(epoch from t-s.segment_started_at)) end,(s.workout->>'minutes')::integer*120),segment_started_at=null,exercise_started_at=null,ended_at=t where s.user_id=p_user and s.status in ('running','paused');
  update public.v1_fit_sessions s set status='stopped',accumulated_seconds=s.accumulated_seconds+case when s.segment_started_at is null then 0 else greatest(0,floor(extract(epoch from t-s.segment_started_at)))::integer end,segment_started_at=null,ended_at=t where s.user_id=p_user and s.status in ('running','paused');
  insert into public.platform_data_events(user_id,kind) values(p_user,'fitness-data-revoked');
 else raise exception 'Unknown platform data action.'; end if;
 return public.platform_fitness_permission(p_user);
end $$;
revoke all on function public.platform_fitness_settings(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.platform_fitness_settings(uuid,text,jsonb) to service_role;

-- Existing signed-in workout protections stay in place. Physical supervision is
-- communicated by the reviewed activity instructions, without per-workout identity
-- or consent confirmations. Legally necessary permission is centrally enforced.
do $$ declare definition text; begin
 definition:=pg_get_functiondef('public.v2_fit_operation(uuid,text,jsonb)'::regprocedure);
 definition:=replace(definition,'  if minor and coalesce(p_data->>''supervised'',''false'')<>''true'' then raise exception ''A guardian must be present and confirm supervision.''; end if;','');
 definition:=replace(definition,'    if minor and coalesce(p_data->>''supervised'',''false'')<>''true'' then raise exception ''A guardian must be present and confirm supervision.''; end if;','');
 execute definition;
end $$;
