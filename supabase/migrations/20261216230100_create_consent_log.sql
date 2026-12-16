-- MA3-172 (X9): who changed which consent flag to what, and when. Append-only: clients can read
-- their own rows and cannot write; set_consent() inserts. Removed with the account.
create table public.consent_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  flag       text not null check (flag in (
    'presence_visible', 'read_receipts', 'push_previews', 'mood_sharing', 'photo_sharing'
  )),
  value      boolean not null,
  changed_at timestamptz not null default now()
);

create index consent_log_user_idx on public.consent_log (user_id, changed_at desc);

alter table public.consent_log enable row level security;
revoke all on public.consent_log from anon, authenticated;
grant select on public.consent_log to authenticated;

create policy consent_log_select on public.consent_log
  for select to authenticated using (user_id = (select auth.uid()));
