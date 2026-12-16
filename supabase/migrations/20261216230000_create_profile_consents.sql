-- MA3-172 (X9): what a person agrees to share. One row per person, one boolean per planned
-- feature that shows something about them to others. Every default is the most private option
-- (off), and a missing row means the defaults. Clients only READ their own row: the single write
-- path is set_consent(), which also writes consent_log, so a change can never skip the log.
--
-- Not stored in profiles (the story's first wording) because profiles is readable by everyone
-- who shares a space; a consent flag is nobody else's business.
create table public.profile_consents (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  presence_visible boolean not null default false, -- online and typing indicators
  read_receipts    boolean not null default false, -- others see when I read their message
  push_previews    boolean not null default false, -- sensitive pushes show their text
  mood_sharing     boolean not null default false, -- my mood is shown to my partner
  photo_sharing    boolean not null default false, -- I may send photos to my partner
  updated_at       timestamptz not null default now()
);

alter table public.profile_consents enable row level security;
revoke all on public.profile_consents from anon, authenticated;
grant select on public.profile_consents to authenticated;

create policy profile_consents_select on public.profile_consents
  for select to authenticated using (user_id = (select auth.uid()));
