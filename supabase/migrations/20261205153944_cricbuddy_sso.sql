-- Atkind Play only. No tables or keys are shared with the CricBuddy database.
create table public.cricbuddy_sso_codes (
  code_hash text primary key check (length(code_hash)=64),
  user_id uuid not null references auth.users(id) on delete cascade,
  auth_session_id uuid not null,
  challenge text not null check (length(challenge)=43),
  display_name text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create table public.cricbuddy_sso_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text unique not null check (length(token_hash)=64),
  user_id uuid not null references auth.users(id) on delete cascade,
  auth_session_id uuid not null,
  expires_at timestamptz not null
);
alter table public.cricbuddy_sso_codes enable row level security;
alter table public.cricbuddy_sso_sessions enable row level security;
revoke all on public.cricbuddy_sso_codes, public.cricbuddy_sso_sessions from public, anon, authenticated;
grant all on public.cricbuddy_sso_codes, public.cricbuddy_sso_sessions to service_role;
create index cricbuddy_sso_codes_expiry on public.cricbuddy_sso_codes(expires_at);
create index cricbuddy_sso_sessions_expiry on public.cricbuddy_sso_sessions(expires_at);

create function public.cricbuddy_sso_exchange(p_code_hash text,p_challenge text,p_token_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_code public.cricbuddy_sso_codes%rowtype; v_expires timestamptz;
begin
  -- Row lock makes simultaneous replays fail, including across app instances.
  select * into v_code from public.cricbuddy_sso_codes where code_hash=p_code_hash for update;
  if not found or v_code.used_at is not null or v_code.expires_at<=now() or v_code.challenge<>p_challenge then return null; end if;
  if not exists(select 1 from auth.sessions where id=v_code.auth_session_id and user_id=v_code.user_id and (not_after is null or not_after>now())) then return null; end if;
  v_expires:=least(now()+interval '30 minutes',coalesce((select not_after from auth.sessions where id=v_code.auth_session_id),now()+interval '30 minutes'));
  update public.cricbuddy_sso_codes set used_at=now() where code_hash=p_code_hash;
  insert into public.cricbuddy_sso_sessions(token_hash,user_id,auth_session_id,expires_at)
  values(p_token_hash,v_code.user_id,v_code.auth_session_id,v_expires);
  return jsonb_build_object('user_id',v_code.user_id,'display_name',v_code.display_name,'expires_at',v_expires);
end $$;

create function public.cricbuddy_sso_session(p_token_hash text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',s.id,'user_id',s.user_id) from public.cricbuddy_sso_sessions s
  join auth.sessions a on a.id=s.auth_session_id and a.user_id=s.user_id
  where s.token_hash=p_token_hash and s.expires_at>now() and (a.not_after is null or a.not_after>now());
$$;

create function public.cricbuddy_sso_reserve_usage(p_session uuid,p_request uuid,p_kind text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_request public.v1_ai_requests%rowtype; v_period uuid; v_credits integer;
begin
  if p_kind not in ('coach','transcribe','speak') then raise exception 'Invalid usage kind'; end if;
  select s.user_id into v_user from public.cricbuddy_sso_sessions s
  join auth.sessions a on a.id=s.auth_session_id and a.user_id=s.user_id
  where s.id=p_session and s.expires_at>now() and (a.not_after is null or a.not_after>now());
  if v_user is null then raise exception 'SSO session expired'; end if;
  if not exists(select 1 from public.profiles where user_id=v_user and adult_declared_at is not null) then raise exception 'Adult account required'; end if;
  if not exists(select 1 from public.v1_ai_settings where id=true and enabled) then raise exception 'Text AI is paused'; end if;
  select id into v_period from public.v1_pass_periods
    where user_id=v_user and status<>'revoked' and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
  if v_period is null then raise exception 'Active paid pass required'; end if;
  if p_kind='coach' then
    -- The original service has no billable cost/idempotency response. Reserve
    -- through the existing ledger and hold the cost as unknown for reconciliation.
    -- Never queue it for a second provider call by the background worker.
    perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
    if exists(select 1 from public.v1_ai_requests where id=p_request) then raise exception 'Usage request already reserved'; end if;
    v_request:=public.v1_ai_enqueue(v_user,p_request,'Original CricBuddy coaching request');
    update public.v1_ai_requests set status='unknown',lease_until=null where id=v_request.id;
  end if;
  select coalesce(sum(delta),0) into v_credits from public.v1_pass_credit_entries where user_id=v_user and period_id=v_period;
  return jsonb_build_object('allowed',true,'credits',v_credits);
end $$;

revoke all on function public.cricbuddy_sso_exchange(text,text,text),public.cricbuddy_sso_session(text),public.cricbuddy_sso_reserve_usage(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.cricbuddy_sso_exchange(text,text,text),public.cricbuddy_sso_session(text),public.cricbuddy_sso_reserve_usage(uuid,uuid,text) to service_role;
