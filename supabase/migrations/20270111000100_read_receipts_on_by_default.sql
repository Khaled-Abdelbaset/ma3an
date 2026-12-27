-- MA3-322 (V7-13): read receipts are on for a new account (owner, 2026-12-27). The app asks, warmly,
-- before they are switched off.
--
-- * Existing accounts are left as they are. consent_log records changes only, and "Not now" on the
--   first-run question was kept on the phone alone, so the database cannot tell "never chose" from
--   "chose off". Nobody is switched on by guess.
-- * Every account gets its row: existing ones without one keep read receipts off (what a missing
--   row has meant until now), and new ones take the new default. So a missing row keeps its old
--   meaning, and older apps show the right state.
-- * Not logged in consent_log: it is a default, not a choice.

-- Before the default changes.
insert into public.profile_consents (user_id, read_receipts)
select id, false from auth.users
on conflict (user_id) do nothing;

alter table public.profile_consents alter column read_receipts set default true;

create function private.create_default_consents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profile_consents (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function private.create_default_consents() from public, anon, authenticated;

create trigger on_auth_user_created_consents
  after insert on auth.users
  for each row execute function private.create_default_consents();
