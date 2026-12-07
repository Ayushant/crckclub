-- A staff-verified age correction must not leave a stale permission band, nor
-- silently carry child/adult processing consent over to a different age group.
create function public.platform_fitness_age_changed()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if old.age_group is not null and new.age_group is distinct from old.age_group then
  update public.platform_fitness_permissions set age_group=new.age_group,status='revoked',updated_at=now() where user_id=new.user_id;
  insert into public.platform_data_events(user_id,kind) values(new.user_id,'fitness-age-permission-renewal');
 end if;
 return new;
end $$;
revoke all on function public.platform_fitness_age_changed() from public,anon,authenticated;
grant execute on function public.platform_fitness_age_changed() to service_role;
create trigger platform_fitness_age_changed after update of age_group on public.v2_fit_people for each row execute function public.platform_fitness_age_changed();
