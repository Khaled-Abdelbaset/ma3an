-- MA3-11 (SM1): the text also goes when nobody calls close_secret().

-- Unsent: the envelope and its text go together.
create function private.wipe_unsent_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wipe_secret(new.id);
  return new;
end;
$$;
revoke all on function private.wipe_unsent_secret() from public, anon, authenticated;

create trigger on_secret_unsent
  after update of deleted_at on public.messages
  for each row when (new.kind = 'secret' and new.deleted_at is not null)
  execute function private.wipe_unsent_secret();

-- The person it was sent to left the Room: a later partner must never get it.
create function private.wipe_secrets_of_leaver()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wipe_secret(b.message_id)
  from private.secret_bodies b
  join public.messages m on m.id = b.message_id
  where m.space_id = old.space_id and m.sender_id <> old.user_id;
  return old;
end;
$$;
revoke all on function private.wipe_secrets_of_leaver() from public, anon, authenticated;

create trigger space_members_wipe_secrets
  after delete on public.space_members
  for each row execute function private.wipe_secrets_of_leaver();

-- The sweep for an app that was closed or lost its network after opening. open_secret()
-- already refuses a text past its deadline; this removes the bytes.
create function private.wipe_due_secrets()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_rows bigint := 0;
  v_id uuid;
begin
  for v_id in
    select message_id from private.secret_bodies
    where deadline <= clock_timestamp()
    for update skip locked
  loop
    perform private.wipe_secret(v_id);
    v_rows := v_rows + 1;
  end loop;
  return v_rows;
end;
$$;
revoke all on function private.wipe_due_secrets() from public, anon, authenticated;

-- Every minute, but only when something is due, so an idle app adds no job_runs rows.
select cron.schedule('wipe_due_secrets', '* * * * *',
  $$select private.run_job('wipe_due_secrets', 'private.wipe_due_secrets'::regproc)
    where exists (select 1 from private.secret_bodies where deadline <= now())$$);
