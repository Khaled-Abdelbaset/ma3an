-- MA3-168 (X5): quiet hours, one row per person. Minutes after local midnight in the person's
-- own time zone (an IANA name such as Africa/Cairo, sent by the phone), so the server can tell
-- whether it is quiet where the receiver is. A push inside the window is not sent; the data stays.
create table public.notification_quiet_hours (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  enabled      boolean not null default false,
  start_minute smallint not null default 1320 check (start_minute between 0 and 1439), -- 22:00
  end_minute   smallint not null default 420  check (end_minute between 0 and 1439),   -- 07:00
  timezone     text not null default 'UTC' check (length(timezone) between 1 and 64),
  updated_at   timestamptz not null default now()
);

alter table public.notification_quiet_hours enable row level security;
revoke all on public.notification_quiet_hours from anon, authenticated;
grant select, insert, update, delete on public.notification_quiet_hours to authenticated;

create policy notification_quiet_hours_select on public.notification_quiet_hours
  for select to authenticated using (user_id = (select auth.uid()));
create policy notification_quiet_hours_insert on public.notification_quiet_hours
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy notification_quiet_hours_update on public.notification_quiet_hours
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notification_quiet_hours_delete on public.notification_quiet_hours
  for delete to authenticated using (user_id = (select auth.uid()));
