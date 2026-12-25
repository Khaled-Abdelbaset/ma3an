-- MA3-322 (V4-8): the preview card of a link in a chat message.
--
-- The sender's phone reads the page and attaches the result, picture included, so the reader's
-- phone never contacts the website. It lives in the message's own row: the same RLS as the words,
-- the same way to the phone's copy, gone when the message goes.
--
-- A preview only exists beside readable words that contain its link. When messages are
-- end-to-end encrypted (PB4) `body` is null, so no readable preview can be stored beside a sealed
-- message: it must then travel inside the sealed payload.
alter table public.messages
  add column link_preview jsonb,
  add column link_preview_at timestamptz;

alter table public.messages
  add constraint messages_link_preview_content check (
    link_preview is null
    or (
      kind = 'text'
      and body is not null
      and jsonb_typeof(link_preview) = 'object'
      and jsonb_typeof(link_preview -> 'url') = 'string'
      and jsonb_typeof(link_preview -> 'title') = 'string'
      and octet_length(link_preview::text) <= 64000
    )
  );

-- Unsending, or editing the link out of the words, takes the preview with it. A trigger, so that
-- unsend_message() and edit_message(), and whatever changes messages later, cannot forget it.
create function private.drop_stale_link_preview()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.link_preview is not null and (
    new.deleted_at is not null
    or new.body is null
    or coalesce(position((new.link_preview ->> 'url') in new.body), 0) = 0
  ) then
    new.link_preview := null;
  end if;
  return new;
end;
$$;

create trigger messages_drop_stale_link_preview
  before update on public.messages
  for each row execute function private.drop_stale_link_preview();

-- The only way to attach a preview: once per message (and again after an edit removed it), by its
-- sender, for a link that is in the words. No rate limit of its own: it adds no rows and each
-- message takes one, so the limits of sending and editing bound it.
--
-- Errors: not_authenticated, invalid_input, not_found (not mine, or not in a room I can read).
create function public.set_link_preview(p_message uuid, p_preview jsonb)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.messages;
  link text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_message is null or p_preview is null or jsonb_typeof(p_preview) <> 'object'
     or octet_length(p_preview::text) > 64000 then
    raise exception 'invalid_input';
  end if;

  select * into result from public.messages m
  where m.id = p_message and m.sender_id = me and m.created_at >= private.room_since(m.space_id)
  for update;
  if not found then raise exception 'not_found'; end if;

  -- Unsent meanwhile, or already has one: nothing to do, and a repeat is not an error.
  if result.deleted_at is not null or result.link_preview is not null then return result; end if;

  link := p_preview ->> 'url';
  if result.kind <> 'text' or result.body is null
     or link is null or link !~* '^(https?://|www\.)' or char_length(link) > 2000
     or position(link in result.body) = 0
     or coalesce(char_length(p_preview ->> 'title'), 0) not between 1 and 200
     or coalesce(char_length(p_preview ->> 'description'), 0) > 300
     or coalesce(char_length(p_preview ->> 'site'), 0) > 80
     -- The picture is the bytes themselves, never an address a phone would have to fetch.
     or coalesce(p_preview ->> 'image', '') !~ '^[A-Za-z0-9+/]*={0,2}$'
     or coalesce(char_length(p_preview ->> 'image'), 0) > 48000
     or (p_preview - array['v', 'url', 'title', 'description', 'site', 'image', 'width', 'height'])
        <> '{}'::jsonb then
    raise exception 'invalid_input';
  end if;

  update public.messages
  set link_preview = p_preview, link_preview_at = clock_timestamp()
  where id = result.id
  returning * into result;
  return result;
end;
$$;

revoke all on function private.drop_stale_link_preview() from public, anon, authenticated;
revoke all on function public.set_link_preview(uuid, jsonb) from public, anon;
grant execute on function public.set_link_preview(uuid, jsonb) to authenticated;
