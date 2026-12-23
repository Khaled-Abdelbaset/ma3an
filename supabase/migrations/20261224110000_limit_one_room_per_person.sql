-- MA3-322: one Room per person. The Room is the couple space, so a person can be in one couple
-- space only. Enforced on space_members, the one place both create_space() and join_space() pass.
--
-- Nothing existing is touched: the trigger runs on new rows only, so an account that already has
-- several couple spaces keeps all of them (the app shows the oldest paired one as the Room).
create function private.refuse_second_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.spaces where id = new.space_id and type = 'couple') then
    return new;
  end if;

  -- Two joins of the same person at the same moment would both see "no Room yet" without this.
  perform pg_advisory_xact_lock(hashtextextended('one_room:' || new.user_id::text, 0));

  if exists (
    select 1
    from public.space_members m
    join public.spaces s on s.id = m.space_id
    where m.user_id = new.user_id and s.type = 'couple' and m.space_id <> new.space_id
  ) then
    raise exception 'already_has_room';
  end if;
  return new;
end;
$$;

revoke all on function private.refuse_second_room() from public, anon, authenticated;

create trigger space_members_one_room
  before insert on public.space_members
  for each row execute function private.refuse_second_room();
