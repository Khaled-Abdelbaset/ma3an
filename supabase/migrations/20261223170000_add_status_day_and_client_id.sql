-- MA3-182 (MS5): two columns on the status log.
--  day:       the sender's local calendar day. Setting a status counts as that day's mood
--             check-in, so "did we check in today?" is read from this log and never stored twice.
--  client_id: chosen by the phone, so a retry after a lost answer cannot add a second entry.
alter table public.statuses
  add column day date not null default current_date,
  add column client_id uuid,
  add constraint statuses_client_key unique (space_id, user_id, client_id);
