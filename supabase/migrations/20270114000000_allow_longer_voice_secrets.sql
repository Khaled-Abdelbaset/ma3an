-- MA3-322: a secret voice note may now be 20 seconds (was 10), asked by the owner. About 80 KB at
-- 32 kbps, so the 100 KB size limit stays. A sealed one carries its length inside the sealed part.

alter table private.secret_bodies
  drop constraint secret_bodies_duration,
  add constraint secret_bodies_duration check (duration_ms between 1000 and 20500);

create or replace function public.send_voice_secret(
  p_space uuid,
  p_id uuid,
  p_audio text,
  p_duration_ms integer
)
returns public.room_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  sound bytea;
  result public.room_secrets;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  -- The length is checked before decoding: 102400 bytes are 136536 characters of base64.
  if p_space is null or p_id is null or p_audio is null or length(p_audio) > 140000
     or p_duration_ms is null or p_duration_ms not between 1000 and 20500 then
    raise exception 'invalid_input';
  end if;
  begin
    sound := decode(p_audio, 'base64');
  exception when others then
    -- The decoder's own message could quote the input.
    raise exception 'invalid_input';
  end;
  -- An m4a file says "ftyp" from its fifth byte.
  if octet_length(sound) not between 12 and 102400
     or substring(sound from 5 for 4) <> convert_to('ftyp', 'UTF8') then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.room_secrets where id = p_id;
  if found then
    if result.space_id = p_space and result.sender_id = me then return result; end if;
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  if (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 minute')
     + (select count(*) from public.room_secrets
        where sender_id = me and sent_at > clock_timestamp() - interval '1 minute') >= 30
     or (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 day')
     + (select count(*) from public.room_secrets
        where sender_id = me and sent_at > clock_timestamp() - interval '1 day') >= 2000 then
    raise exception 'rate_limited';
  end if;

  insert into public.room_secrets (id, space_id, sender_id, kind)
  values (p_id, p_space, me, 'voice')
  returning * into result;
  insert into private.secret_bodies (secret_id, audio, duration_ms)
  values (p_id, sound, p_duration_ms);
  return result;
end;
$$;
