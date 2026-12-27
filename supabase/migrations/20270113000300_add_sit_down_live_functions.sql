-- MA3-322 (docs/SIT_DOWN_PLAN.md): the sit-down itself. Each call locks the Room's sit-down, so two
-- phones cannot move it at once, and is safe to repeat after a lost answer.
--
-- Errors: not_authenticated, not_found, not_couple, no_partner, not_switched, stale_epoch,
-- invalid_input, not_started, ended, thanks_first, not_your_turn, card_open.

create function public.start_sit(p_cycle uuid)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  cycle public.sit_cycles := private.lock_sit_cycle(p_cycle);
begin
  if cycle.ended_at is not null then raise exception 'ended'; end if;
  if cycle.started_at is not null then return cycle; end if;

  -- Last month's sealed letters open now.
  update public.sit_items set shown_at = clock_timestamp()
  where space_id = cycle.space_id and slot = 'letter' and shown_at is null
    and cycle_id <> cycle.id
    and created_at >= private.board_since(cycle.space_id);

  update public.sit_cycles
  set started_at = clock_timestamp(), started_by = me, turn = me, rev = rev + 1
  where id = p_cycle
  returning * into cycle;
  return cycle;
end;
$$;

-- Puts a card on the table: one of mine on my turn, or either person's card that was set aside.
create function public.show_sit_card(p_cycle uuid, p_item uuid)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  cycle public.sit_cycles := private.lock_sit_cycle(p_cycle);
  item public.sit_items;
  other uuid;
begin
  if cycle.ended_at is not null then raise exception 'ended'; end if;
  if cycle.started_at is null then raise exception 'not_started'; end if;
  if cycle.card_id = p_item then return cycle; end if;
  if cycle.card_id is not null then raise exception 'card_open'; end if;
  if (select count(distinct author_id) from public.sit_items
      where cycle_id = p_cycle and slot = 'thanks') < 2 then
    raise exception 'thanks_first';
  end if;

  select * into item from public.sit_items
  where id = p_item and cycle_id = p_cycle and slot in ('note', 'face')
    and created_at >= private.board_since(cycle.space_id)
  for update;
  if not found then raise exception 'not_found'; end if;

  if item.shown_at is not null then
    if item.later_at is null then raise exception 'not_found'; end if;
    update public.sit_items set later_at = null where id = p_item;
    update public.sit_cycles set card_id = p_item, rev = rev + 1
    where id = p_cycle returning * into cycle;
    return cycle;
  end if;

  if item.author_id <> me then raise exception 'not_found'; end if;
  if cycle.turn is distinct from me then raise exception 'not_your_turn'; end if;
  update public.sit_items set shown_at = clock_timestamp() where id = p_item;

  select user_id into other from public.space_members
  where space_id = cycle.space_id and user_id <> me;
  update public.sit_cycles
  set card_id = p_item,
      done_users = array_remove(done_users, me),
      -- The next card is the other's, unless they have nothing left.
      turn = case when other = any (done_users) then me else other end,
      rev = rev + 1
  where id = p_cycle
  returning * into cycle;
  return cycle;
end;
$$;

-- What became of the card on the table: talked about, set aside for later, or a promise. Either
-- person may say. p_owner is one of the two, or null for both.
create function public.settle_sit_card(
  p_cycle uuid,
  p_item uuid,
  p_outcome text,
  p_promise_id uuid default null,
  p_owner uuid default null,
  p_sealed text default null,
  p_epoch integer default null
)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  cycle public.sit_cycles := private.lock_sit_cycle(p_cycle);
begin
  if p_outcome is null or p_outcome not in ('talked', 'later', 'promise') then
    raise exception 'invalid_input';
  end if;
  -- Already settled, by this call or by the other phone.
  if cycle.card_id is distinct from p_item then return cycle; end if;
  if cycle.ended_at is not null then raise exception 'ended'; end if;

  if p_outcome = 'promise' then
    if p_promise_id is null or (p_owner is not null and not exists (
         select 1 from public.space_members
         where space_id = cycle.space_id and user_id = p_owner)) then
      raise exception 'invalid_input';
    end if;
    perform private.check_sit_sealed(cycle.space_id, p_sealed, p_epoch, 4000);
    insert into public.sit_promises (id, cycle_id, space_id, item_id, owner_id, sealed, epoch)
    values (p_promise_id, p_cycle, cycle.space_id, p_item, p_owner, p_sealed, p_epoch)
    on conflict (id) do nothing;
  end if;

  if p_outcome = 'later' then
    update public.sit_items set later_at = clock_timestamp() where id = p_item;
  else
    update public.sit_items set settled_at = clock_timestamp() where id = p_item;
  end if;
  update public.sit_cycles set card_id = null, rev = rev + 1
  where id = p_cycle returning * into cycle;
  return cycle;
end;
$$;

-- "That's all I have" (p_done true), or "wait, I have one". A person's own word: the server never
-- counts anyone's cards.
create function public.pass_sit_turn(p_cycle uuid, p_done boolean)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  cycle public.sit_cycles := private.lock_sit_cycle(p_cycle);
  other uuid;
begin
  if cycle.ended_at is not null then raise exception 'ended'; end if;
  if cycle.started_at is null then raise exception 'not_started'; end if;
  if p_done is null then raise exception 'invalid_input'; end if;
  select user_id into other from public.space_members
  where space_id = cycle.space_id and user_id <> me;

  if p_done then
    if me = any (cycle.done_users) then return cycle; end if;
    update public.sit_cycles
    set done_users = array_append(done_users, me),
        turn = case when turn = me then
                 case when other = any (done_users) then null else other end
               else turn end,
        rev = rev + 1
    where id = p_cycle returning * into cycle;
  else
    if not me = any (cycle.done_users) then return cycle; end if;
    update public.sit_cycles
    set done_users = array_remove(done_users, me), turn = coalesce(turn, me), rev = rev + 1
    where id = p_cycle returning * into cycle;
  end if;
  return cycle;
end;
$$;

-- Ends the sit-down and opens the next month's cycle. What its owner shared and never reached is
-- shown now; everything private stays with its owner.
create function public.end_sit(p_cycle uuid, p_next_id uuid, p_next_due date)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  cycle public.sit_cycles := private.lock_sit_cycle(p_cycle);
begin
  if p_next_id is null or p_next_due is null
     or p_next_due not between current_date and current_date + 100 then
    raise exception 'invalid_input';
  end if;
  if cycle.ended_at is not null then return cycle; end if;
  if cycle.started_at is null then raise exception 'not_started'; end if;

  update public.sit_items set shown_at = clock_timestamp()
  where cycle_id = p_cycle and shown_at is null and shared and slot in ('note', 'face');

  update public.sit_cycles
  set ended_at = clock_timestamp(), turn = null, card_id = null, rev = rev + 1
  where id = p_cycle
  returning * into cycle;

  insert into public.sit_cycles (id, space_id, due_day, planned_day)
  values (p_next_id, cycle.space_id, p_next_due, p_next_due);
  return cycle;
end;
$$;

-- Done, or still. Either partner may say.
create function public.set_sit_promise_done(p_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  promise public.sit_promises;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into promise from public.sit_promises where id = p_id;
  if not found or private.room_since(promise.space_id) is null
     or promise.created_at < private.board_since(promise.space_id) then
    raise exception 'not_found';
  end if;
  if p_done is null then raise exception 'invalid_input'; end if;
  update public.sit_promises
  set done_at = case when p_done then coalesce(done_at, clock_timestamp()) end,
      done_by = case when p_done then coalesce(done_by, me) end
  where id = p_id;
end;
$$;

revoke all on function
  public.start_sit(uuid),
  public.show_sit_card(uuid, uuid),
  public.settle_sit_card(uuid, uuid, text, uuid, uuid, text, integer),
  public.pass_sit_turn(uuid, boolean),
  public.end_sit(uuid, uuid, date),
  public.set_sit_promise_done(uuid, boolean)
  from public, anon;
grant execute on function
  public.start_sit(uuid),
  public.show_sit_card(uuid, uuid),
  public.settle_sit_card(uuid, uuid, text, uuid, uuid, text, integer),
  public.pass_sit_turn(uuid, boolean),
  public.end_sit(uuid, uuid, date),
  public.set_sit_promise_done(uuid, boolean)
  to authenticated;
