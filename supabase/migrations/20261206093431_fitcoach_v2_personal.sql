-- FitCoach v2. No catalogue is seeded or represented as professionally reviewed.
-- Server-only mutations, invoker functions, owner RLS, immutable programme versions.
create table public.v2_fit_reviewers (
 id uuid primary key default gen_random_uuid(), name text not null, qualification text not null,
 evidence_reference text not null, verified_by uuid not null references auth.users(id),
 verified_at timestamptz not null default now(), active boolean not null default true
);
create table public.v2_fit_library (
 id uuid primary key default gen_random_uuid(), slug text not null, version integer not null check(version>0),
 age_group text not null check(age_group in ('under5','5-12','13-17','18-64','65+')),
 goal text not null check(goal in ('general','strength','stamina','cricket','mobility')),
 experience text not null check(experience in ('beginner','intermediate','advanced')),
 sports text[] not null, locations text[] not null, equipment text[] not null default '{}',
 minutes integer not null check(minutes between 1 and 60), days integer not null check(days between 2 and 6),
 title text not null, explanation text not null, program jsonb not null,
 status text not null default 'draft' check(status in ('draft','published','retired')),
 reviewer_id uuid references public.v2_fit_reviewers(id), review_reference text,
 rights_reference text, reviewed_at timestamptz, published_at timestamptz,
 unique(slug,version),
 check(status <> 'published' or (reviewer_id is not null and review_reference is not null and rights_reference is not null and reviewed_at is not null and published_at is not null)),
 check(age_group <> 'under5' or (goal in ('general','mobility') and experience='beginner' and minutes<=15 and equipment='{}'))
);
create table public.v2_fit_people (
 user_id uuid primary key references auth.users(id) on delete cascade,
 age_group text check(age_group in ('under5','5-12','13-17','18-64','65+')),
 assessment jsonb, safety_hold text check(safety_hold in ('concern','unsure','pain')),
 current_plan uuid, revision integer not null default 0, notice text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- No identity documents are stored here. A staff-verified reference to an approved
-- adult identity/parental-authority check is required in addition to consent.
create table public.v2_fit_guardian_checks (
 guardian_id uuid not null references auth.users(id) on delete cascade,
 child_id uuid not null references public.v2_fit_people(user_id) on delete cascade,
 evidence_reference text not null, verified_by uuid not null references auth.users(id),
 verified_at timestamptz not null default now(), expires_at timestamptz not null,
 check(expires_at>verified_at), primary key(guardian_id,child_id), check(guardian_id<>child_id)
);
create table public.v2_fit_consents (
 id uuid primary key default gen_random_uuid(), child_id uuid not null references public.v2_fit_people(user_id) on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null default now()+interval '24 hours',
 guardian_id uuid references auth.users(id), status text not null default 'pending' check(status in ('pending','granted','revoked')),
 scope text not null default 'fitcoach-v2-2026-12', granted_at timestamptz, revoked_at timestamptz,
 created_at timestamptz not null default now(), check(guardian_id is null or guardian_id<>child_id)
);
create index v2_fit_consents_child on public.v2_fit_consents(child_id,created_at desc);
create index v2_fit_consents_guardian on public.v2_fit_consents(guardian_id);
create table public.v2_fit_plans (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.v2_fit_people(user_id) on delete cascade,
 library_id uuid not null references public.v2_fit_library(id), assessment jsonb not null,
 title text not null, explanation text not null, start_day date not null, weeks jsonb not null,
 days integer not null, minutes integer not null, created_at timestamptz not null default now()
);
alter table public.v2_fit_people add foreign key(current_plan) references public.v2_fit_plans(id);
create index v2_fit_plans_owner on public.v2_fit_plans(user_id,created_at desc);
create table public.v2_fit_workouts (
 id uuid primary key default gen_random_uuid(), plan_id uuid not null references public.v2_fit_plans(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, day date not null,
 variants jsonb not null, variant integer not null default 0 check(variant>=0), unique(plan_id,day)
);
create index v2_fit_workouts_owner on public.v2_fit_workouts(user_id,day);
create table public.v2_fit_sessions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 workout_id uuid not null unique references public.v2_fit_workouts(id), workout jsonb not null,
 status text not null default 'running' check(status in ('running','paused','stopped','completed')),
 exercise_index integer not null default 0, completed_ids text[] not null default '{}',
 elapsed_seconds numeric not null default 0 check(elapsed_seconds>=0), segment_started_at timestamptz default now(),
 exercise_seconds numeric not null default 0 check(exercise_seconds>=0), exercise_started_at timestamptz default now(),
 rest_until timestamptz, minimum_rest_until timestamptz, paused_rest numeric not null default 0,
 paused_minimum_rest numeric not null default 0, created_at timestamptz not null default now(),
 ended_at timestamptz, feedback text check(feedback in ('easy','right','hard','pain')),
 feedback_at timestamptz,
 check((status='running' and segment_started_at is not null) or (status<>'running' and segment_started_at is null))
);
create unique index v2_fit_one_active on public.v2_fit_sessions(user_id) where status in ('running','paused');
create index v2_fit_sessions_owner on public.v2_fit_sessions(user_id,created_at desc);
create table public.v2_fit_events (
 id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null, reference text, actor_id uuid references auth.users(id), created_at timestamptz not null default now()
);
create index v2_fit_events_owner on public.v2_fit_events(user_id,created_at desc);

do $$ declare t text; begin
 foreach t in array array['v2_fit_reviewers','v2_fit_library','v2_fit_people','v2_fit_guardian_checks','v2_fit_consents','v2_fit_plans','v2_fit_workouts','v2_fit_sessions','v2_fit_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
 foreach t in array array['v2_fit_people','v2_fit_plans','v2_fit_workouts','v2_fit_sessions'] loop
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using(user_id=(select auth.uid()))',t);
 end loop;
end $$;
grant usage,select on sequence public.v2_fit_events_id_seq to service_role;

-- This is an invoker function: only the server service role may execute it.
create function public.v2_fit_operation(p_user uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare
 person public.v2_fit_people%rowtype; lib public.v2_fit_library%rowtype;
 plan public.v2_fit_plans%rowtype; workout public.v2_fit_workouts%rowtype;
 session public.v2_fit_sessions%rowtype; consent public.v2_fit_consents%rowtype;
 t timestamptz:=clock_timestamp(); today date:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;
 age text; minor boolean; allowed boolean; why text; message text;
 week jsonb; slot jsonb; ex jsonb; base_day date; week_i integer; index_i integer;
 elapsed numeric; active numeric; result jsonb; plan_json jsonb; session_json jsonb;
 schedule jsonb; history jsonb; progress jsonb; target uuid; feedback text;
begin
 if p_user is null or not exists(select 1 from auth.users where id=p_user and deleted_at is null and is_anonymous is not true) then raise exception 'Sign in again.'; end if;
 -- Serialise every mutation and snapshot for an account, including consent/safety.
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,8271));
 insert into public.v2_fit_people(user_id) values(p_user) on conflict do nothing;
 select * into person from public.v2_fit_people where user_id=p_user for update;

 if p_action='plan' then
  age:=p_data->>'ageGroup';
  if age is null or age not in ('under5','5-12','13-17','18-64','65+') then raise exception 'Choose a valid age group.'; end if;
  if person.age_group is not null and person.age_group<>age then raise exception 'Ask a verified reviewer to correct your age group before changing it.'; end if;
  update public.v2_fit_people set age_group=age,updated_at=t where user_id=p_user returning * into person;
 end if;
 minor:=person.age_group in ('under5','5-12','13-17');
 select * into consent from public.v2_fit_consents c where c.child_id=p_user and c.status='granted'
  and c.expires_at>t and exists(select 1 from public.v2_fit_guardian_checks g where g.guardian_id=c.guardian_id and g.child_id=c.child_id and g.expires_at>t)
  order by c.created_at desc limit 1;
 allowed:=person.safety_hold is null and (not coalesce(minor,false) or consent.id is not null);
 why:=case when person.safety_hold is not null then 'Training is paused for a safety concern. A qualified reviewer must record clearance before training can restart.'
  when minor and consent.id is null then 'A guardian must sign in, complete an adult identity and parental-authority check, and consent before the assessment can be saved or training can begin.' else null end;

 if p_action='safety' then
  if p_data->>'safety' not in ('concern','unsure','pain') then raise exception 'Choose a safety response.'; end if;
  update public.v2_fit_people set safety_hold=p_data->>'safety',updated_at=t where user_id=p_user;
  insert into public.v2_fit_events(user_id,kind,actor_id) values(p_user,'safety-hold',p_user);
  allowed:=false; why:='Training is paused for a safety concern. A qualified reviewer must record clearance before training can restart.';
 elsif p_action='consent-request' then
  if not coalesce(minor,false) then raise exception 'Save the age group before requesting guardian consent.'; end if;
  if length(coalesce(p_data->>'hash',''))<>64 then raise exception 'Invalid consent request.'; end if;
  -- Keep already granted consent until explicit withdrawal. Expire pending links.
  update public.v2_fit_consents set expires_at=t where child_id=p_user and status='pending';
  insert into public.v2_fit_consents(child_id,token_hash) values(p_user,p_data->>'hash');
 elsif p_action='plan' then
  if exists(select 1 from public.v2_fit_sessions where user_id=p_user and status in ('running','paused')) or exists(select 1 from public.v1_fit_sessions where user_id=p_user and status in ('running','paused')) then raise exception 'Stop the active workout before updating your assessment.'; end if;
  -- A minor's goal/health/preferences are never persisted before consent.
  if allowed then
   if p_data->>'safety'<>'none' then raise exception 'Record a safety hold before planning exercise.'; end if;
   update public.v2_fit_people set assessment=p_data,notice=null,revision=revision+1,updated_at=t where user_id=p_user returning * into person;
   select l.* into lib from public.v2_fit_library l join public.v2_fit_reviewers r on r.id=l.reviewer_id and r.active
    where l.status='published' and l.age_group=person.age_group and l.goal=p_data->>'goal' and l.experience=p_data->>'experience'
    and (p_data->>'sport')=any(l.sports) and (p_data->>'location')=any(l.locations)
    and l.equipment<@array(select jsonb_array_elements_text(p_data->'equipment'))
    and l.minutes<=(p_data->>'minutes')::integer and l.days<=(p_data->>'days')::integer
    order by l.days desc,l.minutes desc,cardinality(l.equipment) desc,l.version desc,l.id limit 1;
   if lib.id is null then
    update public.v2_fit_people set current_plan=null,notice='Assessment saved. No professionally reviewed programme currently matches these preferences and age group. Training remains unavailable; your previous workout history is preserved.' where user_id=p_user;
   else
    base_day:=today;
    insert into public.v2_fit_plans(user_id,library_id,assessment,title,explanation,start_day,weeks,days,minutes)
     values(p_user,lib.id,p_data,lib.title,lib.explanation,base_day,lib.program->'weeks',lib.days,lib.minutes) returning * into plan;
    week_i:=0;
    for week in select value from jsonb_array_elements(lib.program->'weeks') loop
     for slot in select value from jsonb_array_elements(week->'workouts') loop
      insert into public.v2_fit_workouts(plan_id,user_id,day,variants)
       values(plan.id,p_user,base_day+week_i*7+(slot->>'offset')::integer,slot->'variants');
     end loop;
     week_i:=week_i+1;
    end loop;
    update public.v2_fit_people set current_plan=plan.id,notice=null where user_id=p_user;
    insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(p_user,'plan-created',plan.id::text,p_user);
   end if;
  end if;
 elsif p_action='start' then
  if not allowed then raise exception '%',why; end if;
  if minor and coalesce(p_data->>'supervised','false')<>'true' then raise exception 'A guardian must be present and confirm supervision.'; end if;
  select * into workout from public.v2_fit_workouts where id=(p_data->>'workoutId')::uuid and user_id=p_user and plan_id=person.current_plan and day=today;
  if not found then raise exception 'Today''s workout is unavailable.'; end if;
  if not exists(select 1 from public.v2_fit_plans p join public.v2_fit_library l on l.id=p.library_id join public.v2_fit_reviewers r on r.id=l.reviewer_id where p.id=workout.plan_id and l.status='published' and r.active) then raise exception 'This programme is awaiting professional review.'; end if;
  select * into session from public.v2_fit_sessions where workout_id=workout.id and user_id=p_user;
  if found then
   if session.status not in ('running','paused') then raise exception 'This workout has already ended. Follow your recovery schedule.'; end if;
  else
   if exists(select 1 from public.v2_fit_sessions where user_id=p_user and status in ('running','paused')) or exists(select 1 from public.v1_fit_sessions where user_id=p_user and status in ('running','paused')) then raise exception 'Finish the active workout first.'; end if;
   insert into public.v2_fit_sessions(user_id,workout_id,workout)
    values(p_user,workout.id,(workout.variants->workout.variant)||jsonb_build_object('id',workout.id,'status','scheduled')) returning * into session;
  end if;
 elsif p_action in ('next','pause','resume','stop','complete','skip-rest','feedback') then
  select * into session from public.v2_fit_sessions where id=(p_data->>'id')::uuid and user_id=p_user for update;
  if not found then raise exception 'Workout unavailable.'; end if;
  if p_action='feedback' then
   feedback:=p_data->>'feedback';
   if session.status<>'completed' or feedback not in ('easy','right','hard','pain') then raise exception 'Complete a workout before giving feedback.'; end if;
   if session.feedback is not null and session.feedback<>feedback then raise exception 'Feedback has already been saved.'; end if;
   if session.feedback is null then
    update public.v2_fit_sessions set feedback=feedback,feedback_at=t where id=session.id returning * into session;
    if feedback='pain' then
     update public.v2_fit_people set safety_hold='pain',updated_at=t where user_id=p_user;
     insert into public.v2_fit_events(user_id,kind,actor_id) values(p_user,'pain-hold',p_user);
     allowed:=false; why:='Training is paused after a pain report. Seek appropriate guidance; a qualified reviewer must record clearance.';
    elsif feedback in ('hard','easy') and allowed then
     -- Only use alternatives already reviewed in the same programme, never
     -- increase sets, intensity or duration arithmetically. Start at easiest.
     update public.v2_fit_workouts w set variant=case when feedback='hard' then greatest(0,w.variant-1)
      when (select count(*) from (select s.feedback from public.v2_fit_sessions s where s.user_id=p_user and s.feedback is not null order by s.feedback_at desc limit 2) q where q.feedback='easy')=2
       then least(jsonb_array_length(w.variants)-1,w.variant+1) else w.variant end
      where w.user_id=p_user and w.plan_id=person.current_plan and w.day>today and not exists(select 1 from public.v2_fit_sessions s where s.workout_id=w.id);
     insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(p_user,'difficulty-feedback',feedback,p_user);
    end if;
   end if;
  elsif p_action in ('stop','pause') then
   if session.status='running' or (p_action='stop' and session.status='paused') then
    elapsed:=session.elapsed_seconds+case when session.segment_started_at is null then 0 else greatest(0,extract(epoch from t-session.segment_started_at)) end;
    active:=session.exercise_seconds+case when session.exercise_started_at is null then 0 else greatest(0,extract(epoch from t-session.exercise_started_at)) end;
    update public.v2_fit_sessions set status=case when p_action='stop' then 'stopped' else 'paused' end,
     elapsed_seconds=least(elapsed,(session.workout->>'minutes')::integer*120),exercise_seconds=active,segment_started_at=null,exercise_started_at=null,
     paused_rest=greatest(0,extract(epoch from session.rest_until-t)),paused_minimum_rest=greatest(0,extract(epoch from session.minimum_rest_until-t)),
     rest_until=null,minimum_rest_until=null,ended_at=case when p_action='stop' then t else null end where id=session.id returning * into session;
   elsif not ((p_action='pause' and session.status='paused') or (p_action='stop' and session.status='stopped')) then raise exception 'This workout has already ended.'; end if;
  else
   if not allowed then raise exception '%',why; end if;
   if not exists(select 1 from public.v2_fit_workouts w join public.v2_fit_plans p on p.id=w.plan_id join public.v2_fit_library l on l.id=p.library_id join public.v2_fit_reviewers r on r.id=l.reviewer_id where w.id=session.workout_id and p.id=person.current_plan and w.day=today and l.status='published' and r.active) then raise exception 'This workout is no longer eligible. Stop it and follow your current schedule.'; end if;
   if session.created_at<t-interval '6 hours' then raise exception 'This workout expired. Stop it before continuing.'; end if;
   if p_action='resume' then
    if minor and coalesce(p_data->>'supervised','false')<>'true' then raise exception 'A guardian must be present and confirm supervision.'; end if;
    if session.status='paused' then
     update public.v2_fit_sessions set status='running',segment_started_at=t,exercise_started_at=t+make_interval(secs=>session.paused_rest::double precision),
      rest_until=case when session.paused_rest>0 then t+make_interval(secs=>session.paused_rest::double precision) end,
      minimum_rest_until=case when session.paused_minimum_rest>0 then t+make_interval(secs=>session.paused_minimum_rest::double precision) end,
      paused_rest=0,paused_minimum_rest=0 where id=session.id returning * into session;
    elsif session.status<>'running' then raise exception 'This workout has already ended.'; end if;
   elsif p_action='next' then
    if session.status<>'running' then raise exception 'Resume the workout first.'; end if;
    if p_data->>'exerciseId'=any(session.completed_ids) then null; -- idempotent retry
    else
     ex:=session.workout->'exercises'->session.exercise_index;
     if ex is null or ex->>'id' is distinct from p_data->>'exerciseId' then raise exception 'Complete exercises in order.'; end if;
     if session.rest_until>t then raise exception 'Finish the recovery period first.'; end if;
     active:=session.exercise_seconds+greatest(0,extract(epoch from t-session.exercise_started_at));
     if active<(ex->>'minSeconds')::integer then raise exception 'Follow the reviewed exercise duration before confirming completion.'; end if;
     update public.v2_fit_sessions set exercise_index=exercise_index+1,completed_ids=array_append(completed_ids,ex->>'id'),exercise_seconds=0,
      rest_until=case when (ex->>'restSeconds')::integer>0 then t+make_interval(secs=>(ex->>'restSeconds')::integer) end,
      minimum_rest_until=case when (ex->>'minRestSeconds')::integer>0 then t+make_interval(secs=>(ex->>'minRestSeconds')::integer) end,
      exercise_started_at=t+make_interval(secs=>(ex->>'restSeconds')::integer) where id=session.id returning * into session;
    end if;
   elsif p_action='skip-rest' then
    if session.status<>'running' or session.rest_until is null then raise exception 'There is no active recovery period.'; end if;
    if session.minimum_rest_until>t then raise exception 'This minimum recovery period cannot be skipped.'; end if;
    update public.v2_fit_sessions set rest_until=null,minimum_rest_until=null,exercise_started_at=least(t,exercise_started_at) where id=session.id returning * into session;
   elsif p_action='complete' then
    if session.status='completed' then null;
    elsif session.status<>'running' or session.exercise_index<>jsonb_array_length(session.workout->'exercises') or session.rest_until>t then raise exception 'Complete every exercise and recovery period first.';
    else
     elapsed:=session.elapsed_seconds+greatest(0,extract(epoch from t-session.segment_started_at));
     update public.v2_fit_sessions set status='completed',elapsed_seconds=least(elapsed,(session.workout->>'minutes')::integer*120),segment_started_at=null,exercise_started_at=null,ended_at=t where id=session.id returning * into session;
    end if;
   end if;
  end if;
 elsif p_action<>'load' then raise exception 'Unknown workout action.';
 end if;

 -- Safety/consent revocation also stops legacy workouts so old URLs cannot
 -- continue exercising around the v2 hold. All elapsed time stays factual.
 if not allowed then
  update public.v2_fit_sessions s set status='stopped',elapsed_seconds=least(s.elapsed_seconds+case when s.segment_started_at is null then 0 else greatest(0,extract(epoch from t-s.segment_started_at)) end,(s.workout->>'minutes')::integer*120),segment_started_at=null,exercise_started_at=null,ended_at=t where s.user_id=p_user and s.status in ('running','paused');
  update public.v1_fit_sessions s set status='stopped',accumulated_seconds=s.accumulated_seconds+case when s.segment_started_at is null then 0 else greatest(0,floor(extract(epoch from t-s.segment_started_at)))::integer end,segment_started_at=null,ended_at=t where s.user_id=p_user and s.status in ('running','paused');
 end if;
 select * into person from public.v2_fit_people where user_id=p_user;
 select * into plan from public.v2_fit_plans where id=person.current_plan and user_id=p_user;
 if plan.id is not null then
  week_i:=least(jsonb_array_length(plan.weeks),greatest(1,(today-plan.start_day)/7+1));
  select coalesce(jsonb_agg(jsonb_build_object('date',d::date,'label',to_char(d,'Dy'),'workout',case when w.id is null then null else (w.variants->w.variant)||jsonb_build_object('id',w.id,'status',case when s.status='completed' then 'completed' else 'scheduled' end) end) order by d),'[]') into schedule
   from generate_series((plan.start_day+(week_i-1)*7)::timestamp,(plan.start_day+(week_i-1)*7+6)::timestamp,interval '1 day') d
   left join public.v2_fit_workouts w on w.plan_id=plan.id and w.day=d::date left join public.v2_fit_sessions s on s.workout_id=w.id;
  plan_json:=jsonb_build_object('id',plan.id,'title',plan.title,'explanation',plan.explanation,'durationWeeks',jsonb_array_length(plan.weeks),'currentWeek',week_i,'daysPerWeek',plan.days,'minutesPerDay',plan.minutes,'schedule',schedule,
   'weeks',(select jsonb_agg(jsonb_build_object('number',ord,'title',w->>'title','status',case when today>=plan.start_day+(ord::integer)*7 then 'elapsed' when ord=week_i then 'current' else 'upcoming' end) order by ord) from jsonb_array_elements(plan.weeks) with ordinality a(w,ord)));
 end if;
 if session.id is null or p_action in ('load','plan','safety','consent-request') then
  select * into session from public.v2_fit_sessions where user_id=p_user and (status in ('running','paused') or (status='completed' and feedback is null)) order by case when status in ('running','paused') then 0 else 1 end,created_at desc limit 1;
 end if;
 if session.id is not null then
  select * into session from public.v2_fit_sessions where id=session.id and user_id=p_user;
  session_json:=jsonb_build_object('id',session.id,'workout',session.workout,'index',session.exercise_index,'completedExerciseIds',session.completed_ids,'status',session.status,'restUntil',session.rest_until,'elapsedSeconds',floor(session.elapsed_seconds),'startedAt',session.segment_started_at,'feedback',session.feedback);
 end if;
 select jsonb_build_object('completedWorkouts',count(*),'completedMinutes',coalesce(floor(sum(elapsed_seconds)/60),0),'completedExercises',coalesce(sum(cardinality(completed_ids)),0),'history',coalesce(jsonb_agg(jsonb_build_object('date',(ended_at at time zone 'Asia/Kolkata')::date,'title',workout->>'title','minutes',floor(elapsed_seconds/60)) order by ended_at desc),'[]')) into progress from public.v2_fit_sessions where user_id=p_user and status='completed';
 select jsonb_build_object('required',coalesce(minor,false),'consented',consent.id is not null,'ageGroup',person.age_group) into result;
 return jsonb_build_object('profile',person.assessment,'plan',plan_json,'today',(select e->'workout' from jsonb_array_elements(coalesce(schedule,'[]')) e where e->>'date'=today::text),
  'session',session_json,'progress',progress,'eligibility',jsonb_build_object('allowed',allowed,'message',coalesce(why,person.notice)),
  'guardian',result,'notice',person.notice,'serverTime',t);
end $$;
revoke all on function public.v2_fit_operation(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.v2_fit_operation(uuid,text,jsonb) to service_role;

-- Fail closed for the old FitCoach API; other tools' account gates are unchanged.
create function public.v2_fit_legacy_guard() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if new.status in ('scheduled','running','paused') and exists(select 1 from public.v2_fit_people p where p.user_id=new.user_id and (p.safety_hold is not null or p.age_group in ('under5','5-12','13-17'))) then raise exception 'Use the age-appropriate FitCoach programme after consent and safety review.'; end if;
 if new.status in ('running','paused') and exists(select 1 from public.v2_fit_sessions s where s.user_id=new.user_id and s.status in ('running','paused')) then raise exception 'Finish the active FitCoach workout first.'; end if;
 return new;
end $$;
revoke all on function public.v2_fit_legacy_guard() from public,anon,authenticated;
grant execute on function public.v2_fit_legacy_guard() to service_role;
create trigger v2_fit_legacy_guard before insert or update on public.v1_fit_sessions for each row execute function public.v2_fit_legacy_guard();

create function public.v2_fit_guardian(p_actor uuid,p_hash text,p_action text,p_accept boolean default false)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.v2_fit_consents%rowtype; age text; t timestamptz:=clock_timestamp();
begin
 if not exists(select 1 from auth.users where id=p_actor and deleted_at is null and is_anonymous is not true) then raise exception 'Sign in again.'; end if;
 select * into c from public.v2_fit_consents where token_hash=p_hash;
 if not found then raise exception 'Consent link unavailable.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(c.child_id::text,8271));
 select * into c from public.v2_fit_consents where id=c.id for update;
 select age_group into age from public.v2_fit_people where user_id=c.child_id;
 if p_actor=c.child_id then raise exception 'A different, verified adult guardian must sign in.'; end if;
 if p_action='grant' then
  if c.status<>'pending' or c.expires_at<=t then raise exception 'This consent link has expired or was already used.'; end if;
  if p_accept is distinct from true then raise exception 'Confirm parental authority, consent and supervision.'; end if;
  if not exists(select 1 from public.v2_fit_guardian_checks where guardian_id=p_actor and child_id=c.child_id and expires_at>t) then raise exception 'Adult identity and parental authority need staff verification before consent can be granted. No assessment or training is unlocked yet.'; end if;
  if exists(select 1 from public.v2_fit_people where user_id=p_actor and age_group in ('under5','5-12','13-17')) then raise exception 'An adult guardian is required.'; end if;
  update public.v2_fit_consents set status='granted',guardian_id=p_actor,granted_at=t,expires_at=t+interval '180 days' where id=c.id returning * into c;
  insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(c.child_id,'guardian-consent',c.id::text,p_actor);
 elsif p_action='revoke' then
  if c.guardian_id is distinct from p_actor then raise exception 'Consent link unavailable.'; end if;
  update public.v2_fit_consents set status='revoked',revoked_at=t where id=c.id returning * into c;
  update public.v2_fit_consents set status='revoked',revoked_at=t where child_id=c.child_id and status='granted';
  perform public.v2_fit_operation(c.child_id,'load');
  insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(c.child_id,'guardian-withdrawal',c.id::text,p_actor);
 elsif p_action<>'load' then raise exception 'Unknown consent action.'; end if;
 return jsonb_build_object('ageGroup',age,'status',case when c.expires_at<=t then 'expired' else c.status end,'scope',c.scope,'isGuardian',c.guardian_id=p_actor,'verified',exists(select 1 from public.v2_fit_guardian_checks where guardian_id=p_actor and child_id=c.child_id and expires_at>t));
end $$;
revoke all on function public.v2_fit_guardian(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.v2_fit_guardian(uuid,text,text,boolean) to service_role;

-- Professional review actions are separate from the end-user API. The local
-- editorial CLI supplies the authenticated staff actor and evidence references.
create function public.v2_fit_review(p_actor uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare rid uuid; target uuid; reviewed public.v2_fit_library%rowtype;
begin
 if not exists(select 1 from public.staff_roles where user_id=p_actor and role in ('admin','coach') and revoked_at is null) then raise exception 'An authorised fitness review owner is required.'; end if;
 if p_action='reviewer' then
  if length(coalesce(p_data->>'name',''))<3 or length(coalesce(p_data->>'qualification',''))<5 or length(coalesce(p_data->>'evidence',''))<8 then raise exception 'Professional qualification and verification evidence are required.'; end if;
  insert into public.v2_fit_reviewers(name,qualification,evidence_reference,verified_by) values(p_data->>'name',p_data->>'qualification',p_data->>'evidence',p_actor) returning id into rid;
 elsif p_action='guardian-check' then
  target:=(p_data->>'userId')::uuid;
  if length(coalesce(p_data->>'evidence',''))<8 then raise exception 'Adult identity and parental-authority verification evidence are required.'; end if;
  if (p_data->>'expiresAt')::timestamptz<=now() or (p_data->>'expiresAt')::timestamptz>now()+interval '1 year' then raise exception 'Choose a verification expiry within one year.'; end if;
  if exists(select 1 from public.v2_fit_people where user_id=target and age_group in ('under5','5-12','13-17')) then raise exception 'An adult guardian is required.'; end if;
  insert into public.v2_fit_guardian_checks(guardian_id,child_id,evidence_reference,verified_by,expires_at) values(target,(p_data->>'childId')::uuid,p_data->>'evidence',p_actor,(p_data->>'expiresAt')::timestamptz)
   on conflict(guardian_id,child_id) do update set evidence_reference=excluded.evidence_reference,verified_by=p_actor,verified_at=now(),expires_at=excluded.expires_at;
  rid:=target;
 elsif p_action='clearance' then
  target:=(p_data->>'userId')::uuid;
  perform pg_advisory_xact_lock(hashtextextended(target::text,8271));
  if not exists(select 1 from public.v2_fit_reviewers where id=(p_data->>'reviewerId')::uuid and active) or length(coalesce(p_data->>'evidence',''))<8 then raise exception 'Qualified review and clearance evidence are required.'; end if;
  update public.v2_fit_people set safety_hold=null,current_plan=null,notice='Safety clearance recorded. Update your assessment before starting a new programme.',updated_at=now() where user_id=target;
  rid:=target;
 elsif p_action='publish' then
  select * into reviewed from public.v2_fit_library where id=(p_data->>'libraryId')::uuid for update;
  if not found or reviewed.status<>'draft' then raise exception 'Only a draft version can be published.'; end if;
  if not exists(select 1 from public.v2_fit_reviewers where id=(p_data->>'reviewerId')::uuid and active) or length(coalesce(p_data->>'reviewReference',''))<8 or length(coalesce(p_data->>'rightsReference',''))<8 then raise exception 'Professional review and content rights evidence are required.'; end if;
  if (p_data->>'reviewedAt')::timestamptz>now() or p_data->>'reviewedAt' is null then raise exception 'Choose the actual completed review date.'; end if;
  update public.v2_fit_library set status='published',reviewer_id=(p_data->>'reviewerId')::uuid,review_reference=p_data->>'reviewReference',rights_reference=p_data->>'rightsReference',reviewed_at=(p_data->>'reviewedAt')::timestamptz,published_at=now() where id=reviewed.id;
  rid:=reviewed.id;
 elsif p_action='retire' then
  update public.v2_fit_library set status='retired' where id=(p_data->>'libraryId')::uuid returning id into rid;
 else raise exception 'Unknown review action.'; end if;
 insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(p_actor,'review-'||p_action,coalesce(p_data->>'evidence',p_data->>'reviewReference',rid::text),p_actor);
 return jsonb_build_object('id',rid);
end $$;
revoke all on function public.v2_fit_review(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.v2_fit_review(uuid,text,jsonb) to service_role;

create function public.v2_fit_version_guard() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if old.status in ('published','retired') and ((to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') or new.status<>'retired') then raise exception 'Reviewed versions are immutable. Create a new draft version.'; end if;
 return new;
end $$;
revoke all on function public.v2_fit_version_guard() from public,anon,authenticated;
grant execute on function public.v2_fit_version_guard() to service_role;
create trigger v2_fit_version_guard before update on public.v2_fit_library for each row execute function public.v2_fit_version_guard();
