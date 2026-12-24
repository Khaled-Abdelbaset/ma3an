-- CP2/CP3: the couple's special dates, kept in the Room. One table serves the three kinds:
--   countdown      repeat 'none',   direction 'until'
--   days together  repeat 'none',   direction 'since'
--   anniversary    repeat 'yearly', direction 'until'
-- The dates are chosen here and nowhere else: nothing reads the Room's lock, whose answer is
-- only a hash and must never come back as "our date".
--
-- Reminders are scheduled on each phone from these rows (REQUIREMENTS: they work offline), so
-- there is no server job and no push.
create table public.special_dates (
  id               uuid primary key default gen_random_uuid(),
  space_id         uuid not null references public.spaces (id) on delete cascade,
  title            text not null
                   check (char_length(btrim(title)) >= 1 and char_length(title) <= 60),
  date             date not null check (date between '1900-01-01' and '2100-12-31'),
  repeat           text not null default 'none' check (repeat in ('none', 'yearly')),
  direction        text not null default 'until' check (direction in ('until', 'since')),
  icon             text not null default 'heart'
                   check (icon in ('heart', 'ring', 'cake', 'plane', 'star')),
  -- days before the day to remind; 0 is the day itself
  reminder_offsets smallint[] not null default '{0,1}'
                   check (reminder_offsets <@ array[0, 1, 3, 7, 30]::smallint[]
                          and cardinality(reminder_offsets) <= 5),
  -- off by default: home is outside the Room lock
  show_on_home     boolean not null default false,
  created_by       uuid default auth.uid() references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint special_dates_yearly_counts_down check (repeat = 'none' or direction = 'until')
);
create index special_dates_space_idx on public.special_dates (space_id);
create index special_dates_created_by_idx on public.special_dates (created_by);

-- Is this my Room, with both of us in it?
create function private.room_has_partner(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.room_since(p_space) is not null
     and (select count(*) from public.space_members where space_id = p_space) = 2;
$$;
revoke all on function private.room_has_partner(uuid) from public, anon;
grant execute on function private.room_has_partner(uuid) to authenticated;

-- A Room keeps at most 50 dates, so no phone is asked to schedule reminders without end.
create function private.limit_special_dates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('special_dates:' || new.space_id::text, 0));
  if (select count(*) from public.special_dates d
      where d.space_id = new.space_id
        and d.created_at >= (select max(m.joined_at) from public.space_members m
                             where m.space_id = new.space_id)) >= 50 then
    raise exception 'too_many_dates';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_special_dates() from public, anon, authenticated;

create trigger special_dates_limit
  before insert on public.special_dates
  for each row execute function private.limit_special_dates();

create function private.touch_special_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.touch_special_date() from public, anon, authenticated;

create trigger special_dates_touch
  before update on public.special_dates
  for each row execute function private.touch_special_date();

alter table public.special_dates enable row level security;
revoke all on public.special_dates from anon, authenticated;
grant select, delete on public.special_dates to authenticated;
-- Who made a row and when are the database's to say: the policies below rely on created_at.
grant insert (space_id, title, date, repeat, direction, icon, reminder_offsets, show_on_home)
  on public.special_dates to authenticated;
grant update (title, date, repeat, direction, icon, reminder_offsets, show_on_home)
  on public.special_dates to authenticated;

-- Either partner reads and changes every date of their Room. Like the board, a later partner
-- sees nothing made before they joined.
create policy special_dates_select on public.special_dates
  for select to authenticated
  using (created_at >= private.board_since(space_id));

create policy special_dates_insert on public.special_dates
  for insert to authenticated
  with check (private.room_has_partner(space_id));

create policy special_dates_update on public.special_dates
  for update to authenticated
  using (created_at >= private.board_since(space_id))
  with check (created_at >= private.board_since(space_id));

create policy special_dates_delete on public.special_dates
  for delete to authenticated
  using (created_at >= private.board_since(space_id));
