-- Guardian deletion must not retain a usable consent or block account erasure.
-- Staff professional-review records remain subject to the existing retention policy.
alter table public.v2_fit_consents drop constraint v2_fit_consents_guardian_id_fkey;
alter table public.v2_fit_consents add foreign key(guardian_id) references auth.users(id) on delete set null;
alter table public.v2_fit_events drop constraint v2_fit_events_actor_id_fkey;
alter table public.v2_fit_events add foreign key(actor_id) references auth.users(id) on delete set null;
create or replace function public.v2_fit_review(p_actor uuid,p_action text,p_data jsonb)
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
 elsif p_action='age-correction' then
  target:=(p_data->>'userId')::uuid;
  perform pg_advisory_xact_lock(hashtextextended(target::text,8271));
  if coalesce(p_data->>'ageGroup','') not in ('under5','5-12','13-17','18-64','65+') or length(coalesce(p_data->>'evidence',''))<8 then raise exception 'Verified age-correction evidence is required.'; end if;
  if exists(select 1 from public.v2_fit_sessions where user_id=target and status in ('running','paused')) then raise exception 'Stop the active workout before correcting the age group.'; end if;
  update public.v2_fit_people set age_group=p_data->>'ageGroup',assessment=null,current_plan=null,notice='Age correction recorded. Complete a new assessment and any required guardian consent.',updated_at=now() where user_id=target;
  update public.v2_fit_consents set status='revoked',revoked_at=now() where child_id=target and status<>'revoked';
  insert into public.v2_fit_events(user_id,kind,reference,actor_id) values(target,'age-correction',p_data->>'evidence',p_actor);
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
