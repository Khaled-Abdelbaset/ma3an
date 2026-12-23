-- MA3-179: switching read receipts off also takes back the read marks already shared, so the
-- partner stops seeing "read" at once and not only for later messages.
create function private.clear_read_marks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.room_receipts set read_at = null, updated_at = now()
  where user_id = new.user_id and read_at is not null;
  return new;
end;
$$;

revoke all on function private.clear_read_marks() from public, anon, authenticated;

create trigger profile_consents_clear_read_marks
  after update of read_receipts on public.profile_consents
  for each row when (old.read_receipts and not new.read_receipts)
  execute function private.clear_read_marks();
