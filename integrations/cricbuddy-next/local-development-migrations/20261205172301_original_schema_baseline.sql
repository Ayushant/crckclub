-- Schema-only production metadata; apply only to local Docker.
BEGIN;
CREATE TABLE public.coaching_sessions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  player_id uuid NOT NULL,
  mode text DEFAULT 'general'::text,
  session_title text DEFAULT 'Coaching Check-in'::text,
  summary_note text,
  turns_count integer DEFAULT 0,
  is_completed boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  tutor_request_id uuid,
  tutor_reserved_at timestamp with time zone
);

CREATE TABLE public.player_memory (
  player_id uuid NOT NULL,
  playing_role text DEFAULT 'unknown'::text,
  key_strengths jsonb DEFAULT '[]'::jsonb,
  current_struggles jsonb DEFAULT '[]'::jsonb,
  recent_matches_summary text DEFAULT ''::text,
  coach_relationship_notes text DEFAULT 'New player at academy. Build trust and assess basics.'::text,
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.players (
  id uuid NOT NULL,
  full_name text NOT NULL,
  gender text NOT NULL,
  age integer NOT NULL,
  ball_type text NOT NULL,
  skill_level text NOT NULL,
  preferred_language text DEFAULT 'hinglish'::text,
  streak_count integer DEFAULT 0,
  last_active_date date,
  form_rating integer DEFAULT 65,
  active_drill text DEFAULT 'Complete your first 3-minute Coach Assessment'::text,
  credits_remaining integer DEFAULT 0,
  active_plan text DEFAULT 'none'::text,
  plan_expires_at timestamp with time zone,
  has_used_trial boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.session_turns (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  session_id uuid NOT NULL,
  player_id uuid NOT NULL,
  user_input text NOT NULL,
  input_mode text DEFAULT 'text'::text,
  coach_spoken_text text NOT NULL,
  assistant_card jsonb,
  created_at timestamp with time zone DEFAULT now(),
  tutor_response jsonb
);

ALTER TABLE public.coaching_sessions ADD CONSTRAINT coaching_sessions_pkey PRIMARY KEY (id);


ALTER TABLE public.player_memory ADD CONSTRAINT player_memory_pkey PRIMARY KEY (player_id);


ALTER TABLE public.players ADD CONSTRAINT players_ball_type_check CHECK ((ball_type = ANY (ARRAY['tennis'::text, 'season'::text, 'both'::text])));

ALTER TABLE public.players ADD CONSTRAINT players_gender_check CHECK ((gender = ANY (ARRAY['male'::text, 'female'::text, 'other'::text])));


ALTER TABLE public.players ADD CONSTRAINT players_pkey PRIMARY KEY (id);

ALTER TABLE public.players ADD CONSTRAINT players_preferred_language_check CHECK ((preferred_language = ANY (ARRAY['english'::text, 'hinglish'::text])));

ALTER TABLE public.players ADD CONSTRAINT players_skill_level_check CHECK ((skill_level = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text])));

ALTER TABLE public.session_turns ADD CONSTRAINT session_turns_input_mode_check CHECK ((input_mode = ANY (ARRAY['text'::text, 'voice_dictation'::text])));

ALTER TABLE public.session_turns ADD CONSTRAINT session_turns_pkey PRIMARY KEY (id);



ALTER TABLE public.coaching_sessions ADD CONSTRAINT coaching_sessions_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE public.player_memory ADD CONSTRAINT player_memory_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE public.players ADD CONSTRAINT players_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.session_turns ADD CONSTRAINT session_turns_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE public.session_turns ADD CONSTRAINT session_turns_session_id_fkey FOREIGN KEY (session_id) REFERENCES coaching_sessions(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.activate_cricbuddy_trial(player_profile jsonb, initial_memory jsonb)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  with new_player as (
    insert into public.players (
      id, full_name, gender, age, ball_type, skill_level, preferred_language,
      streak_count, last_active_date, form_rating, active_drill, credits_remaining,
      active_plan, plan_expires_at, has_used_trial
    )
    select
      profile.id, profile.full_name, profile.gender, profile.age, profile.ball_type,
      profile.skill_level, profile.preferred_language, profile.streak_count,
      profile.last_active_date, profile.form_rating, profile.active_drill,
      profile.credits_remaining, profile.active_plan, profile.plan_expires_at,
      profile.has_used_trial
    from pg_catalog.jsonb_populate_record(null::public.players, player_profile) as profile
    on conflict (id) do nothing
    returning id
  )
  insert into public.player_memory (
    player_id, playing_role, key_strengths, current_struggles,
    recent_matches_summary, coach_relationship_notes
  )
  select
    new_player.id, memory.playing_role, memory.key_strengths, memory.current_struggles,
    memory.recent_matches_summary, memory.coach_relationship_notes
  from new_player
  cross join pg_catalog.jsonb_populate_record(null::public.player_memory, initial_memory) as memory;
$function$;
CREATE OR REPLACE FUNCTION public.complete_cricbuddy_drill(target_player uuid, expected_drill text)
 RETURNS TABLE(form_rating integer, streak_count integer)
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  with activity_day as (
    select (pg_catalog.now() at time zone 'Asia/Kolkata')::date as today
  )
  update public.players as player
  set active_drill = null,
      form_rating = least(99, coalesce(player.form_rating, 65) + 1),
      streak_count = case
        when player.last_active_date >= activity_day.today then coalesce(player.streak_count, 1)
        when player.last_active_date = activity_day.today - 1 then coalesce(player.streak_count, 0) + 1
        else 1
      end,
      last_active_date = greatest(player.last_active_date, activity_day.today),
      updated_at = pg_catalog.now()
  from activity_day
  where player.id = target_player
    and pg_catalog.btrim(expected_drill) <> ''
    and player.active_drill = expected_drill
  returning player.form_rating, player.streak_count;
$function$;
CREATE OR REPLACE FUNCTION public.credit_cricbuddy_pack(target_player uuid, pack_plan text, pack_replies integer, pack_days integer, request_id uuid)
 RETURNS TABLE(credits_remaining integer, active_plan text, plan_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  insert into cricbuddy_private.coach_pack_requests (player_id, request_id, plan)
  select player.id, credit_cricbuddy_pack.request_id, pack_plan
  from public.players as player
  where player.id = target_player
  on conflict on constraint coach_pack_requests_pkey do nothing;

  if found then
    return query
      update public.players as player
      set credits_remaining = coalesce(player.credits_remaining, 0) + pack_replies,
          active_plan = pack_plan,
          plan_expires_at = greatest(player.plan_expires_at, pg_catalog.now()) + pg_catalog.make_interval(hours => 24 * pack_days),
          updated_at = pg_catalog.now()
      where player.id = target_player
      returning player.credits_remaining, player.active_plan, player.plan_expires_at;
    return;
  end if;

  if exists (
    select 1 from cricbuddy_private.coach_pack_requests as previous
    where previous.player_id = target_player
      and previous.request_id = credit_cricbuddy_pack.request_id
      and previous.plan <> pack_plan
  ) then
    raise exception 'Top-up request is already assigned to a different pack' using errcode = '22023';
  end if;

  return query
    select player.credits_remaining, player.active_plan, player.plan_expires_at
    from public.players as player
    where player.id = target_player;
end;
$function$;
CREATE OR REPLACE FUNCTION public.finish_cricbuddy_reply(target_player uuid, target_session uuid, request_key uuid, turn_input text, turn_input_mode text, coach_response jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  wallet_credits integer;
  session_turns_count integer;
  memory_patch jsonb := coach_response -> 'memory_update';
  drill text := coach_response ->> 'new_active_drill';
  strength text := memory_patch ->> 'add_strength';
  struggle text := memory_patch ->> 'add_struggle';
begin
  select credits_remaining into wallet_credits from public.players where id = target_player for update;
  perform 1 from public.coaching_sessions
  where id = target_session and player_id = target_player and tutor_request_id = request_key;
  if not found then return null; end if;

  if coach_response is null then
    update public.players set credits_remaining = coalesce(credits_remaining, 0) + 1
    where id = target_player;
    update public.coaching_sessions set tutor_request_id = null, tutor_reserved_at = null
    where id = target_session;
    return null;
  end if;

  insert into public.session_turns (id, session_id, player_id, user_input, input_mode, coach_spoken_text, assistant_card, tutor_response)
  values (request_key, target_session, target_player, turn_input, turn_input_mode,
          coach_response ->> 'spoken_text', coach_response -> 'assistant_card', coach_response);

  update public.coaching_sessions
  set turns_count = coalesce(turns_count, 0) + 1,
      session_title = coach_response ->> 'session_title',
      summary_note = coach_response ->> 'summary_note',
      updated_at = now(), tutor_request_id = null, tutor_reserved_at = null
  where id = target_session
  returning turns_count into session_turns_count;

  if drill is not null then
    update public.players set active_drill = drill where id = target_player;
  end if;

  if memory_patch <> '{}'::jsonb then
    insert into public.player_memory (player_id) values (target_player) on conflict (player_id) do nothing;
    update public.player_memory
    set playing_role = coalesce(memory_patch ->> 'playing_role', playing_role),
        recent_matches_summary = coalesce(memory_patch ->> 'recent_matches_summary', recent_matches_summary),
        coach_relationship_notes = coalesce(memory_patch ->> 'coach_relationship_notes', coach_relationship_notes),
        key_strengths = case when strength is null or key_strengths ? strength then key_strengths
          else coalesce(key_strengths, '[]'::jsonb) || jsonb_build_array(strength) end,
        current_struggles = case when struggle is null or current_struggles ? struggle then current_struggles
          else coalesce(current_struggles, '[]'::jsonb) || jsonb_build_array(struggle) end,
        updated_at = now()
    where player_id = target_player;
  end if;

  return jsonb_build_object('credits', wallet_credits, 'turnsCount', session_turns_count);
end;
$function$;
CREATE OR REPLACE FUNCTION public.reserve_cricbuddy_reply(target_player uuid, target_session uuid, request_key uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  expired_reservations integer;
  existing_request uuid;
begin
  -- Acquire the wallet lock first in both RPCs, including during stale recovery.
  perform 1 from public.players where id = target_player for update;
  if not found then return 'NOT_FOUND'; end if;

  update public.coaching_sessions
  set tutor_request_id = null, tutor_reserved_at = null
  where player_id = target_player and tutor_request_id is not null
    and tutor_reserved_at < clock_timestamp() - interval '90 seconds';
  get diagnostics expired_reservations = row_count;
  if expired_reservations > 0 then
    update public.players
    set credits_remaining = coalesce(credits_remaining, 0) + expired_reservations
    where id = target_player;
  end if;

  select tutor_request_id into existing_request
  from public.coaching_sessions
  where id = target_session and player_id = target_player;
  if not found then return 'NOT_FOUND'; end if;

  if exists (select 1 from public.session_turns where id = request_key) then
    return 'ALREADY_SAVED';
  end if;
  if existing_request is not null then return 'SESSION_BUSY'; end if;

  update public.players
  set credits_remaining = credits_remaining - 1
  where id = target_player and credits_remaining > 0 and plan_expires_at > clock_timestamp();
  if not found then return 'NO_CREDITS'; end if;

  update public.coaching_sessions
  set tutor_request_id = request_key, tutor_reserved_at = clock_timestamp()
  where id = target_session and player_id = target_player;
  return 'RESERVED';
end;
$function$;
CREATE INDEX coaching_sessions_player_updated_idx ON public.coaching_sessions USING btree (player_id, updated_at DESC NULLS LAST);

CREATE INDEX coaching_sessions_tutor_reservation_idx ON public.coaching_sessions USING btree (player_id, tutor_reserved_at) WHERE (tutor_request_id IS NOT NULL);

CREATE INDEX session_turns_coach_history_idx ON public.session_turns USING btree (session_id, created_at DESC, id DESC);

ALTER TABLE public.coaching_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.player_memory ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.session_turns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own memory" ON public.player_memory AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((auth.uid() = player_id));

CREATE POLICY "Users can insert own profile" ON public.players AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((auth.uid() = id));

CREATE POLICY "Users can insert own sessions" ON public.coaching_sessions AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((auth.uid() = player_id));

CREATE POLICY "Users can update own basic profile" ON public.players AS PERMISSIVE FOR UPDATE TO PUBLIC USING ((auth.uid() = id));

CREATE POLICY "Users can view own memory" ON public.player_memory AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = player_id));

CREATE POLICY "Users can view own profile" ON public.players AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = id));

CREATE POLICY "Users can view own sessions" ON public.coaching_sessions AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = player_id));

CREATE POLICY "Users can view own turns" ON public.session_turns AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = player_id));

REVOKE ALL ON TABLE public.coaching_sessions FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON TABLE public.player_memory FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON TABLE public.players FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON TABLE public.session_turns FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT ON TABLE public.player_memory TO service_role;

GRANT INSERT ON TABLE public.players TO service_role;

GRANT INSERT ON TABLE public.session_turns TO service_role;

GRANT REFERENCES ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES ON TABLE public.player_memory TO anon;

GRANT REFERENCES ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES ON TABLE public.player_memory TO service_role;

GRANT REFERENCES ON TABLE public.players TO anon;

GRANT REFERENCES ON TABLE public.players TO authenticated;

GRANT REFERENCES ON TABLE public.players TO service_role;

GRANT REFERENCES ON TABLE public.session_turns TO anon;

GRANT REFERENCES ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES ON TABLE public.session_turns TO service_role;

GRANT SELECT ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT ON TABLE public.player_memory TO service_role;

GRANT SELECT ON TABLE public.players TO service_role;

GRANT SELECT ON TABLE public.session_turns TO service_role;

GRANT TRIGGER ON TABLE public.coaching_sessions TO anon;

GRANT TRIGGER ON TABLE public.coaching_sessions TO authenticated;

GRANT TRIGGER ON TABLE public.coaching_sessions TO service_role;

GRANT TRIGGER ON TABLE public.player_memory TO anon;

GRANT TRIGGER ON TABLE public.player_memory TO authenticated;

GRANT TRIGGER ON TABLE public.player_memory TO service_role;

GRANT TRIGGER ON TABLE public.players TO anon;

GRANT TRIGGER ON TABLE public.players TO authenticated;

GRANT TRIGGER ON TABLE public.players TO service_role;

GRANT TRIGGER ON TABLE public.session_turns TO anon;

GRANT TRIGGER ON TABLE public.session_turns TO authenticated;

GRANT TRIGGER ON TABLE public.session_turns TO service_role;

GRANT TRUNCATE ON TABLE public.coaching_sessions TO anon;

GRANT TRUNCATE ON TABLE public.coaching_sessions TO authenticated;

GRANT TRUNCATE ON TABLE public.coaching_sessions TO service_role;

GRANT TRUNCATE ON TABLE public.player_memory TO anon;

GRANT TRUNCATE ON TABLE public.player_memory TO authenticated;

GRANT TRUNCATE ON TABLE public.player_memory TO service_role;

GRANT TRUNCATE ON TABLE public.players TO anon;

GRANT TRUNCATE ON TABLE public.players TO authenticated;

GRANT TRUNCATE ON TABLE public.players TO service_role;

GRANT TRUNCATE ON TABLE public.session_turns TO anon;

GRANT TRUNCATE ON TABLE public.session_turns TO authenticated;

GRANT TRUNCATE ON TABLE public.session_turns TO service_role;

GRANT UPDATE ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE ON TABLE public.player_memory TO service_role;

GRANT UPDATE ON TABLE public.players TO service_role;

GRANT INSERT (active_drill) ON TABLE public.players TO service_role;

GRANT INSERT (active_plan) ON TABLE public.players TO service_role;

GRANT INSERT (age) ON TABLE public.players TO service_role;

GRANT INSERT (assistant_card) ON TABLE public.session_turns TO service_role;

GRANT INSERT (ball_type) ON TABLE public.players TO service_role;

GRANT INSERT (coach_relationship_notes) ON TABLE public.player_memory TO service_role;

GRANT INSERT (coach_spoken_text) ON TABLE public.session_turns TO service_role;

GRANT INSERT (created_at) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (created_at) ON TABLE public.players TO service_role;

GRANT INSERT (created_at) ON TABLE public.session_turns TO service_role;

GRANT INSERT (credits_remaining) ON TABLE public.players TO service_role;

GRANT INSERT (current_struggles) ON TABLE public.player_memory TO service_role;

GRANT INSERT (form_rating) ON TABLE public.players TO service_role;

GRANT INSERT (full_name) ON TABLE public.players TO service_role;

GRANT INSERT (gender) ON TABLE public.players TO service_role;

GRANT INSERT (has_used_trial) ON TABLE public.players TO service_role;

GRANT INSERT (id) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (id) ON TABLE public.players TO service_role;

GRANT INSERT (id) ON TABLE public.session_turns TO service_role;

GRANT INSERT (input_mode) ON TABLE public.session_turns TO service_role;

GRANT INSERT (is_completed) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (key_strengths) ON TABLE public.player_memory TO service_role;

GRANT INSERT (last_active_date) ON TABLE public.players TO service_role;

GRANT INSERT (mode) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (plan_expires_at) ON TABLE public.players TO service_role;

GRANT INSERT (player_id) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (player_id) ON TABLE public.player_memory TO service_role;

GRANT INSERT (player_id) ON TABLE public.session_turns TO service_role;

GRANT INSERT (playing_role) ON TABLE public.player_memory TO service_role;

GRANT INSERT (preferred_language) ON TABLE public.players TO service_role;

GRANT INSERT (recent_matches_summary) ON TABLE public.player_memory TO service_role;

GRANT INSERT (session_id) ON TABLE public.session_turns TO service_role;

GRANT INSERT (session_title) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (skill_level) ON TABLE public.players TO service_role;

GRANT INSERT (streak_count) ON TABLE public.players TO service_role;

GRANT INSERT (summary_note) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (turns_count) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (tutor_request_id) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (tutor_reserved_at) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (tutor_response) ON TABLE public.session_turns TO service_role;

GRANT INSERT (updated_at) ON TABLE public.coaching_sessions TO service_role;

GRANT INSERT (updated_at) ON TABLE public.player_memory TO service_role;

GRANT INSERT (updated_at) ON TABLE public.players TO service_role;

GRANT INSERT (user_input) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (active_drill) ON TABLE public.players TO anon;

GRANT REFERENCES (active_drill) ON TABLE public.players TO authenticated;

GRANT REFERENCES (active_drill) ON TABLE public.players TO service_role;

GRANT REFERENCES (active_plan) ON TABLE public.players TO anon;

GRANT REFERENCES (active_plan) ON TABLE public.players TO authenticated;

GRANT REFERENCES (active_plan) ON TABLE public.players TO service_role;

GRANT REFERENCES (age) ON TABLE public.players TO anon;

GRANT REFERENCES (age) ON TABLE public.players TO authenticated;

GRANT REFERENCES (age) ON TABLE public.players TO service_role;

GRANT REFERENCES (assistant_card) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (assistant_card) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (assistant_card) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (ball_type) ON TABLE public.players TO anon;

GRANT REFERENCES (ball_type) ON TABLE public.players TO authenticated;

GRANT REFERENCES (ball_type) ON TABLE public.players TO service_role;

GRANT REFERENCES (coach_relationship_notes) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (coach_relationship_notes) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (coach_relationship_notes) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (coach_spoken_text) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (coach_spoken_text) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (coach_spoken_text) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (created_at) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (created_at) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (created_at) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (created_at) ON TABLE public.players TO anon;

GRANT REFERENCES (created_at) ON TABLE public.players TO authenticated;

GRANT REFERENCES (created_at) ON TABLE public.players TO service_role;

GRANT REFERENCES (created_at) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (created_at) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (created_at) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (credits_remaining) ON TABLE public.players TO anon;

GRANT REFERENCES (credits_remaining) ON TABLE public.players TO authenticated;

GRANT REFERENCES (credits_remaining) ON TABLE public.players TO service_role;

GRANT REFERENCES (current_struggles) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (current_struggles) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (current_struggles) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (form_rating) ON TABLE public.players TO anon;

GRANT REFERENCES (form_rating) ON TABLE public.players TO authenticated;

GRANT REFERENCES (form_rating) ON TABLE public.players TO service_role;

GRANT REFERENCES (full_name) ON TABLE public.players TO anon;

GRANT REFERENCES (full_name) ON TABLE public.players TO authenticated;

GRANT REFERENCES (full_name) ON TABLE public.players TO service_role;

GRANT REFERENCES (gender) ON TABLE public.players TO anon;

GRANT REFERENCES (gender) ON TABLE public.players TO authenticated;

GRANT REFERENCES (gender) ON TABLE public.players TO service_role;

GRANT REFERENCES (has_used_trial) ON TABLE public.players TO anon;

GRANT REFERENCES (has_used_trial) ON TABLE public.players TO authenticated;

GRANT REFERENCES (has_used_trial) ON TABLE public.players TO service_role;

GRANT REFERENCES (id) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (id) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (id) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (id) ON TABLE public.players TO anon;

GRANT REFERENCES (id) ON TABLE public.players TO authenticated;

GRANT REFERENCES (id) ON TABLE public.players TO service_role;

GRANT REFERENCES (id) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (id) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (id) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (input_mode) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (input_mode) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (input_mode) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (is_completed) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (is_completed) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (is_completed) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (key_strengths) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (key_strengths) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (key_strengths) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (last_active_date) ON TABLE public.players TO anon;

GRANT REFERENCES (last_active_date) ON TABLE public.players TO authenticated;

GRANT REFERENCES (last_active_date) ON TABLE public.players TO service_role;

GRANT REFERENCES (mode) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (mode) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (mode) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (plan_expires_at) ON TABLE public.players TO anon;

GRANT REFERENCES (plan_expires_at) ON TABLE public.players TO authenticated;

GRANT REFERENCES (plan_expires_at) ON TABLE public.players TO service_role;

GRANT REFERENCES (player_id) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (player_id) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (player_id) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (player_id) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (player_id) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (player_id) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (player_id) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (player_id) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (player_id) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (playing_role) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (playing_role) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (playing_role) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (preferred_language) ON TABLE public.players TO anon;

GRANT REFERENCES (preferred_language) ON TABLE public.players TO authenticated;

GRANT REFERENCES (preferred_language) ON TABLE public.players TO service_role;

GRANT REFERENCES (recent_matches_summary) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (recent_matches_summary) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (recent_matches_summary) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (session_id) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (session_id) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (session_id) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (session_title) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (session_title) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (session_title) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (skill_level) ON TABLE public.players TO anon;

GRANT REFERENCES (skill_level) ON TABLE public.players TO authenticated;

GRANT REFERENCES (skill_level) ON TABLE public.players TO service_role;

GRANT REFERENCES (streak_count) ON TABLE public.players TO anon;

GRANT REFERENCES (streak_count) ON TABLE public.players TO authenticated;

GRANT REFERENCES (streak_count) ON TABLE public.players TO service_role;

GRANT REFERENCES (summary_note) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (summary_note) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (summary_note) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (turns_count) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (turns_count) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (turns_count) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (tutor_request_id) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (tutor_request_id) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (tutor_request_id) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (tutor_reserved_at) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (tutor_reserved_at) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (tutor_reserved_at) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (tutor_response) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (tutor_response) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (tutor_response) ON TABLE public.session_turns TO service_role;

GRANT REFERENCES (updated_at) ON TABLE public.coaching_sessions TO anon;

GRANT REFERENCES (updated_at) ON TABLE public.coaching_sessions TO authenticated;

GRANT REFERENCES (updated_at) ON TABLE public.coaching_sessions TO service_role;

GRANT REFERENCES (updated_at) ON TABLE public.player_memory TO anon;

GRANT REFERENCES (updated_at) ON TABLE public.player_memory TO authenticated;

GRANT REFERENCES (updated_at) ON TABLE public.player_memory TO service_role;

GRANT REFERENCES (updated_at) ON TABLE public.players TO anon;

GRANT REFERENCES (updated_at) ON TABLE public.players TO authenticated;

GRANT REFERENCES (updated_at) ON TABLE public.players TO service_role;

GRANT REFERENCES (user_input) ON TABLE public.session_turns TO anon;

GRANT REFERENCES (user_input) ON TABLE public.session_turns TO authenticated;

GRANT REFERENCES (user_input) ON TABLE public.session_turns TO service_role;

GRANT SELECT (active_drill) ON TABLE public.players TO authenticated;

GRANT SELECT (active_drill) ON TABLE public.players TO service_role;

GRANT SELECT (active_plan) ON TABLE public.players TO authenticated;

GRANT SELECT (active_plan) ON TABLE public.players TO service_role;

GRANT SELECT (age) ON TABLE public.players TO authenticated;

GRANT SELECT (age) ON TABLE public.players TO service_role;

GRANT SELECT (assistant_card) ON TABLE public.session_turns TO service_role;

GRANT SELECT (ball_type) ON TABLE public.players TO authenticated;

GRANT SELECT (ball_type) ON TABLE public.players TO service_role;

GRANT SELECT (coach_relationship_notes) ON TABLE public.player_memory TO service_role;

GRANT SELECT (coach_spoken_text) ON TABLE public.session_turns TO service_role;

GRANT SELECT (created_at) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (created_at) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (created_at) ON TABLE public.players TO service_role;

GRANT SELECT (created_at) ON TABLE public.session_turns TO service_role;

GRANT SELECT (credits_remaining) ON TABLE public.players TO authenticated;

GRANT SELECT (credits_remaining) ON TABLE public.players TO service_role;

GRANT SELECT (current_struggles) ON TABLE public.player_memory TO service_role;

GRANT SELECT (form_rating) ON TABLE public.players TO authenticated;

GRANT SELECT (form_rating) ON TABLE public.players TO service_role;

GRANT SELECT (full_name) ON TABLE public.players TO authenticated;

GRANT SELECT (full_name) ON TABLE public.players TO service_role;

GRANT SELECT (gender) ON TABLE public.players TO authenticated;

GRANT SELECT (gender) ON TABLE public.players TO service_role;

GRANT SELECT (has_used_trial) ON TABLE public.players TO authenticated;

GRANT SELECT (has_used_trial) ON TABLE public.players TO service_role;

GRANT SELECT (id) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (id) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (id) ON TABLE public.players TO authenticated;

GRANT SELECT (id) ON TABLE public.players TO service_role;

GRANT SELECT (id) ON TABLE public.session_turns TO service_role;

GRANT SELECT (input_mode) ON TABLE public.session_turns TO service_role;

GRANT SELECT (is_completed) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (key_strengths) ON TABLE public.player_memory TO service_role;

GRANT SELECT (last_active_date) ON TABLE public.players TO authenticated;

GRANT SELECT (last_active_date) ON TABLE public.players TO service_role;

GRANT SELECT (mode) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (mode) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (plan_expires_at) ON TABLE public.players TO authenticated;

GRANT SELECT (plan_expires_at) ON TABLE public.players TO service_role;

GRANT SELECT (player_id) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (player_id) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (player_id) ON TABLE public.player_memory TO authenticated;

GRANT SELECT (player_id) ON TABLE public.player_memory TO service_role;

GRANT SELECT (player_id) ON TABLE public.session_turns TO service_role;

GRANT SELECT (playing_role) ON TABLE public.player_memory TO authenticated;

GRANT SELECT (playing_role) ON TABLE public.player_memory TO service_role;

GRANT SELECT (preferred_language) ON TABLE public.players TO authenticated;

GRANT SELECT (preferred_language) ON TABLE public.players TO service_role;

GRANT SELECT (recent_matches_summary) ON TABLE public.player_memory TO service_role;

GRANT SELECT (session_id) ON TABLE public.session_turns TO service_role;

GRANT SELECT (session_title) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (session_title) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (skill_level) ON TABLE public.players TO authenticated;

GRANT SELECT (skill_level) ON TABLE public.players TO service_role;

GRANT SELECT (streak_count) ON TABLE public.players TO authenticated;

GRANT SELECT (streak_count) ON TABLE public.players TO service_role;

GRANT SELECT (summary_note) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (summary_note) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (turns_count) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (tutor_request_id) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (tutor_reserved_at) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (tutor_response) ON TABLE public.session_turns TO service_role;

GRANT SELECT (updated_at) ON TABLE public.coaching_sessions TO authenticated;

GRANT SELECT (updated_at) ON TABLE public.coaching_sessions TO service_role;

GRANT SELECT (updated_at) ON TABLE public.player_memory TO service_role;

GRANT SELECT (updated_at) ON TABLE public.players TO service_role;

GRANT SELECT (user_input) ON TABLE public.session_turns TO service_role;

GRANT UPDATE (active_drill) ON TABLE public.players TO service_role;

GRANT UPDATE (active_plan) ON TABLE public.players TO service_role;

GRANT UPDATE (age) ON TABLE public.players TO service_role;

GRANT UPDATE (ball_type) ON TABLE public.players TO authenticated;

GRANT UPDATE (ball_type) ON TABLE public.players TO service_role;

GRANT UPDATE (coach_relationship_notes) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (created_at) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (created_at) ON TABLE public.players TO service_role;

GRANT UPDATE (credits_remaining) ON TABLE public.players TO service_role;

GRANT UPDATE (current_struggles) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (form_rating) ON TABLE public.players TO service_role;

GRANT UPDATE (full_name) ON TABLE public.players TO service_role;

GRANT UPDATE (gender) ON TABLE public.players TO service_role;

GRANT UPDATE (has_used_trial) ON TABLE public.players TO service_role;

GRANT UPDATE (id) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (id) ON TABLE public.players TO service_role;

GRANT UPDATE (is_completed) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (key_strengths) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (last_active_date) ON TABLE public.players TO service_role;

GRANT UPDATE (mode) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (plan_expires_at) ON TABLE public.players TO service_role;

GRANT UPDATE (player_id) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (player_id) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (playing_role) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (preferred_language) ON TABLE public.players TO authenticated;

GRANT UPDATE (preferred_language) ON TABLE public.players TO service_role;

GRANT UPDATE (recent_matches_summary) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (session_title) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (skill_level) ON TABLE public.players TO authenticated;

GRANT UPDATE (skill_level) ON TABLE public.players TO service_role;

GRANT UPDATE (streak_count) ON TABLE public.players TO service_role;

GRANT UPDATE (summary_note) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (turns_count) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (tutor_request_id) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (tutor_reserved_at) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (updated_at) ON TABLE public.coaching_sessions TO service_role;

GRANT UPDATE (updated_at) ON TABLE public.player_memory TO service_role;

GRANT UPDATE (updated_at) ON TABLE public.players TO service_role;

REVOKE ALL ON FUNCTION public.activate_cricbuddy_trial(player_profile jsonb, initial_memory jsonb) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.complete_cricbuddy_drill(target_player uuid, expected_drill text) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.credit_cricbuddy_pack(target_player uuid, pack_plan text, pack_replies integer, pack_days integer, request_id uuid) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.finish_cricbuddy_reply(target_player uuid, target_session uuid, request_key uuid, turn_input text, turn_input_mode text, coach_response jsonb) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.reserve_cricbuddy_reply(target_player uuid, target_session uuid, request_key uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.activate_cricbuddy_trial(player_profile jsonb, initial_memory jsonb) TO service_role;

GRANT EXECUTE ON FUNCTION public.complete_cricbuddy_drill(target_player uuid, expected_drill text) TO service_role;

GRANT EXECUTE ON FUNCTION public.credit_cricbuddy_pack(target_player uuid, pack_plan text, pack_replies integer, pack_days integer, request_id uuid) TO service_role;

GRANT EXECUTE ON FUNCTION public.finish_cricbuddy_reply(target_player uuid, target_session uuid, request_key uuid, turn_input text, turn_input_mode text, coach_response jsonb) TO service_role;

GRANT EXECUTE ON FUNCTION public.reserve_cricbuddy_reply(target_player uuid, target_session uuid, request_key uuid) TO service_role;
COMMIT;

