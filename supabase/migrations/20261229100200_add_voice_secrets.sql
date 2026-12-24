-- SM1, owner's addition: a secret is words OR a voice note of at most 10 seconds.
--
-- The audio (mono 32 kbps AAC, about 40 KB) sits in private.secret_bodies beside where the words
-- would be, with no storage file and no link: open_secret() hands it out once, and every wipe
-- that removes a row (close, deadline, taken back, partner leaving) removes the audio with it.

alter table public.room_secrets
  add column kind text not null default 'text'
    constraint room_secrets_kind check (kind in ('text', 'voice')),
  -- A timer is for words; a voice note plays once.
  add constraint room_secrets_voice_has_no_timer check (kind = 'text' or seconds is null);

alter table private.secret_bodies
  alter column body drop not null,
  add column audio bytea constraint secret_bodies_audio_size
    check (octet_length(audio) between 1 and 102400),
  add column duration_ms integer constraint secret_bodies_duration
    check (duration_ms between 1000 and 10500),
  add constraint secret_bodies_one_kind check (
    (body is null) <> (audio is null) and (audio is null) = (duration_ms is null)
  );

-- Seals a voice note for my partner. p_audio is the m4a file in base64. Same rules, lock and
-- limits as send_secret(). The duration is the phone's word; the size limit is what holds.
-- Errors: not_authenticated, invalid_input, not_member, not_couple, no_partner, rate_limited.
create function public.send_voice_secret(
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
     or p_duration_ms is null or p_duration_ms not between 1000 and 10500 then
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

-- open_secret() again, now also answering with the audio (base64) and its length. A new result
-- shape means drop and create; the arguments are the same. View once keeps the two minutes, which
-- cover the envelope (about three seconds), the chime and ten seconds of voice, with a retry.
drop function public.open_secret(uuid, uuid);

create function public.open_secret(p_secret uuid, p_open_id uuid)
returns table (
  status text, body text, seconds integer, remaining_ms integer, audio text, duration_ms integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant uuid := auth.uid();
  envelope public.room_secrets;
  words private.secret_bodies;
  t timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_secret is null or p_open_id is null then raise exception 'invalid_input'; end if;

  select * into envelope from public.room_secrets s
  where s.id = p_secret and s.sender_id <> me and s.sent_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;

  -- Two taps, two phones of one person, or the sender taking it back wait here for each other.
  select * into words from private.secret_bodies b where b.secret_id = p_secret for update;
  t := clock_timestamp();

  if not found then
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer;
    return;
  end if;

  if words.open_id is null then
    -- View once: two minutes to read before it goes even if the app never closes it.
    -- Timer: the seconds, plus 30 for the envelope's opening, a slow network or a retry.
    words.deadline := t + make_interval(secs => coalesce(envelope.seconds + 30, 120));
    update private.secret_bodies b set open_id = p_open_id, deadline = words.deadline
    where b.secret_id = p_secret;
    update public.room_secrets s set opened_at = t where s.id = p_secret;
  elsif t >= words.deadline then
    perform private.wipe_secret(p_secret);
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer;
    return;
  elsif words.open_id <> p_open_id then
    return query
      select 'already_opened'::text, null::text, null::integer, 0, null::text, null::integer;
    return;
  end if;

  return query select 'open'::text, words.body, envelope.seconds,
    greatest(0, floor(extract(epoch from words.deadline - t) * 1000))::integer,
    -- encode() breaks base64 into lines.
    translate(encode(words.audio, 'base64'), E'\n', ''), words.duration_ms;
end;
$$;

revoke all on function
  public.send_voice_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid)
  from public, anon;
grant execute on function
  public.send_voice_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid)
  to authenticated;
