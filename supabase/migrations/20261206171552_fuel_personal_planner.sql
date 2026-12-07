-- Additive Fuel storage. Existing meals, preferences, shopping and hydration stay intact.
create table public.v2_fuel_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 state jsonb not null check(jsonb_typeof(state)='object' and octet_length(state::text)<=200000
   and coalesce(state->>'version'='1' and state->'profile'->>'ageGroup' in ('18-64','65+'),false)),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
alter table public.v2_fuel_state enable row level security;
revoke all on public.v2_fuel_state from anon,authenticated;
grant select,insert,update,delete on public.v2_fuel_state to service_role;
-- API checks verified identity and the existing adult account declaration.
-- Minors and anonymous visitors use the device-only planner without verification screens.
notify pgrst,'reload schema';
