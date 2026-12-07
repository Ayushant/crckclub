-- These server-only RPCs receive the verified account ID from getUser().
-- FK constraints enforce user existence; no private Auth table privileges are added.
-- Anonymous Supabase accounts are rejected in the API before these functions run.
grant select,update on public.v1_fit_sessions to service_role;
grant select on public.staff_roles to service_role;
create or replace function public.v2_fit_operation(p_user uuid,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare
 person public.v2_fit_people%rowtype; lib public.v2_fit_library%rowtype;
 plan public.v2_fit_plans%rowtype; workout public.v2_fit_workouts%rowtype;
 session public.v2_fit_sessions%rowtype; consent public.v2_fit_consents%rowtype;
 t timestamptz:=clock_timestamp(); today date:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;
 age text; minor boolean; allowed boolean; why text; message text;
 week jsonb; slot jsonb; ex jsonb; base_day date; week_i integer; index_i integer;
 elapsed numeric; active numeric; result jsonb; plan_json jsonb; session_json jsonb;
 schedule jsonb; history jsonb; progress jsonb; target uuid; difficulty text;
begin
 if p_user is null then raise exception 'Sign in again.'; end if;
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
    -- Replanning cannot reset fatigue/recovery from a previous programme.
    select greatest(today,coalesce(max(w.day+greatest((lib.program->>'minimumRecoveryDays')::integer,coalesce((oldlib.program->>'minimumRecoveryDays')::integer,1))),today)) into base_day
     from public.v2_fit_sessions s join public.v2_fit_workouts w on w.id=s.workout_id join public.v2_fit_plans oldplan on oldplan.id=w.plan_id join public.v2_fit_library oldlib on oldlib.id=oldplan.library_id
     where s.user_id=p_user and (s.status='completed' or cardinality(s.completed_ids)>0 or s.elapsed_seconds>=60);
    insert into public.v2_fit_plans(user_id,library_id,assessment,title,explanation,start_day,weeks,days,minutes)
     values(p_user,lib.id,p_data,lib.title,lib.explanation,base_day,lib.program->'weeks',lib.days,lib.minutes) returning * into plan;
    week_i:=0;
    for week in select value from jsonb_array_elements(lib.program->'weeks') loop
     for slot in select value from jsonb_array_elements(week->'workouts') loop
      insert into public.v2_fit_workouts(plan_id,user_id,day,variants)
       values(plan.id,p_user,base_day+week_i*7+(slot->>'offset')::integer,(select jsonb_agg(v||jsonb_build_object('safetyInstructions',lib.program->'safetyInstructions','supervision',lib.program->>'supervision')) from jsonb_array_elements(slot->'variants') v));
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
  if exists(select 1 from public.v2_fit_sessions s join public.v2_fit_workouts oldw on oldw.id=s.workout_id join public.v2_fit_plans oldp on oldp.id=oldw.plan_id join public.v2_fit_library oldl on oldl.id=oldp.library_id join public.v2_fit_plans newp on newp.id=workout.plan_id join public.v2_fit_library newl on newl.id=newp.library_id
   where s.user_id=p_user and s.workout_id<>workout.id and (s.status='completed' or cardinality(s.completed_ids)>0 or s.elapsed_seconds>=60)
   and oldw.day+greatest(coalesce((oldl.program->>'minimumRecoveryDays')::integer,1),coalesce((newl.program->>'minimumRecoveryDays')::integer,1))>today) then raise exception 'Follow the reviewed recovery schedule before starting another workout.'; end if;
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
   difficulty:=p_data->>'feedback';
   if session.status<>'completed' or difficulty not in ('easy','right','hard','pain') then raise exception 'Complete a workout before giving feedback.'; end if;
   if session.feedback is not null and session.feedback<>difficulty then raise exception 'Feedback has already been saved.'; end if;
   if session.feedback is null then
    update public.v2_fit_sessions set feedback=difficulty,feedback_at=t where id=session.id returning * into session;
    if difficulty='pain' then
     update public.v2_fit_people set safety_hold='pain',updated_at=t where user_id=p_user;
     insert into public.v2_fit_events(user_id,kind,actor_id) values(p_user,'pain-hold',p_user);
     allowed:=false; why:='Training is paused after a pain report. Seek appropriate guidance; a qualified reviewer must record clearance.';
    elsif difficulty in ('hard','easy') and allowed then
     -- Only use alternatives already reviewed in the same programme, never
     -- increase sets, intensity or duration arithmetically. Start at easiest.
     update public.v2_fit_workouts w set variant=case when difficulty='hard' then greatest(0,w.variant-1)
      when (select count(*) from (select s.feedback from public.v2_fit_sessions s where s.user_id=p_user and s.feedback is not null order by s.feedback_at desc limit 2) q where q.feedback='easy')=2
       then least(jsonb_array_length(w.variants)-1,w.variant+1) else w.variant end
      where w.user_id=p_user and w.plan_id=person.current_plan and w.day>today and not exists(select 1 from public.v2_fit_sessions s where s.workout_id=w.id);
     insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(p_user,'difficulty-feedback',difficulty,p_user);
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
   'weeks',(select jsonb_agg(jsonb_build_object('number',ord,'title',w->>'title','status',case when not exists(select 1 from public.v2_fit_workouts wx left join public.v2_fit_sessions sx on sx.workout_id=wx.id where wx.plan_id=plan.id and wx.day>=plan.start_day+(ord::integer-1)*7 and wx.day<plan.start_day+ord::integer*7 and (sx.status is null or sx.status<>'completed')) then 'completed' when today>=plan.start_day+(ord::integer)*7 then 'elapsed' when ord=week_i then 'current' else 'upcoming' end) order by ord) from jsonb_array_elements(plan.weeks) with ordinality a(w,ord)));
 end if;
 if session.id is null or p_action in ('load','plan','safety','consent-request') then
  select * into session from public.v2_fit_sessions where user_id=p_user and (status in ('running','paused') or (status='completed' and v2_fit_sessions.feedback is null)) order by case when status in ('running','paused') then 0 else 1 end,created_at desc limit 1;
 end if;
 if session.id is not null then
  select * into session from public.v2_fit_sessions where id=session.id and user_id=p_user;
  session_json:=jsonb_build_object('id',session.id,'workout',session.workout,'index',session.exercise_index,'completedExerciseIds',session.completed_ids,'status',session.status,'restUntil',session.rest_until,'elapsedSeconds',floor(session.elapsed_seconds),'startedAt',session.segment_started_at,'feedback',session.feedback);
 end if;
 select jsonb_build_object('completedWorkouts',count(*),'completedMinutes',coalesce(floor(sum(s.elapsed_seconds)/60),0),'completedExercises',coalesce(sum(cardinality(s.completed_ids)),0),'history',coalesce(jsonb_agg(jsonb_build_object('date',(s.ended_at at time zone 'Asia/Kolkata')::date,'title',s.workout->>'title','minutes',floor(s.elapsed_seconds/60)) order by s.ended_at desc),'[]')) into progress from public.v2_fit_sessions s where s.user_id=p_user and s.status='completed';
 select jsonb_build_object('required',coalesce(minor,false),'consented',consent.id is not null,'ageGroup',person.age_group) into result;
 return jsonb_build_object('profile',person.assessment,'plan',plan_json,'today',(select e->'workout' from jsonb_array_elements(coalesce(schedule,'[]')) e where e->>'date'=today::text),
  'session',session_json,'progress',progress,'eligibility',jsonb_build_object('allowed',allowed,'message',coalesce(why,person.notice)),
  'guardian',result,'notice',person.notice,'serverTime',t);
end $$;
create or replace function public.v2_fit_guardian(p_actor uuid,p_hash text,p_action text,p_accept boolean default false)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.v2_fit_consents%rowtype; age text; t timestamptz:=clock_timestamp();
begin
 if p_actor is null then raise exception 'Sign in again.'; end if;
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
