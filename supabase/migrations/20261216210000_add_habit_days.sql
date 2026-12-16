-- MA3-40 (P4): a habit can repeat on chosen weekdays. `days` is a bitmask of weekdays,
-- bit 0 = Sunday ... bit 6 = Saturday (the same numbering as JavaScript's Date.getDay()), so
-- 127 means every day and is the default: existing habits do not change. At least one day must
-- be set. `days_from` is the first local day (YYYY-MM-DD) the current schedule counts from, set
-- by the app to tomorrow whenever the schedule changes (the "counts from the next day" rule);
-- null means it always applied. Days before it are treated as every day.
alter table public.habits
  add column days smallint not null default 127,
  add column days_from date;

alter table public.habits
  add constraint habits_days_valid check (days between 1 and 127);
