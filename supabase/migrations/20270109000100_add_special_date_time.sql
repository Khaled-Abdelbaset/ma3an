-- MA3-322 (V6-11): a special date may have a time of day, on the phone's local clock like its day.
-- Optional, so version 6, which never names the column, keeps reading, adding and changing dates.
--
-- A sealed row keeps its time inside `sealed` only. The column is emptied whenever a row is
-- sealed, also by `seal_existing`, which predates it; and like the name and the day, a readable
-- time is refused once the Room is switched.

alter table public.special_dates
  add column at_time time,
  add constraint special_dates_sealed_time check (sealed is null or at_time is null);
grant insert (at_time), update (at_time) on public.special_dates to authenticated;

create function private.clear_sealed_date_time()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sealed is not null then new.at_time := null; end if;
  return new;
end;
$$;
revoke all on function private.clear_sealed_date_time() from public, anon, authenticated;

-- Before-triggers run in name order: this one empties the column before the guard looks.
create trigger special_dates_clear_time
  before insert or update on public.special_dates
  for each row execute function private.clear_sealed_date_time();

drop trigger special_dates_guard_sealed on public.special_dates;
create trigger special_dates_guard_sealed
  before insert or update on public.special_dates
  for each row execute function
    private.guard_room_values('sealed', 'epoch', 'title', 'date', 'at_time');
