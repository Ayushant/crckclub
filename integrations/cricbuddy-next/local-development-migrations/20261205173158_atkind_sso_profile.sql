-- LOCAL DEVELOPMENT ONLY. Atkind has no verified age; do not invent it.
-- No production database or existing profile values are modified.
alter table public.players alter column age drop not null;
