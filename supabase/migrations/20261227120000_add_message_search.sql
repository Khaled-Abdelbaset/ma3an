-- MA3-11 (SM7): search the Room's text messages.
--
-- Arabic is typed loosely, so both sides are folded before they are compared: harakat and tatweel
-- are dropped, the alef, hamza, ya and ta marbuta spellings count as one letter, and Arabic digits
-- count as Latin ones. Only the comparison is folded; what is stored and shown never changes.
create function private.search_text(p_text text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select translate(
    regexp_replace(lower(p_text), '[\u064B-\u065F\u0670\u0640]', '', 'g'),
    'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩',
    'اااايهوي0123456789');
$$;

revoke all on function private.search_text(text) from public, anon;
grant execute on function private.search_text(text) to authenticated;

-- One page of matches, newest first, older than (p_before_at, p_before_id).
--
-- Security invoker: the read policy of messages decides what can be found, so another Room, the
-- time before I joined and what I deleted for me are all left out without being repeated here.
--
-- Only kind 'text' with a body is searched. That is an allow list on purpose: an unsent message
-- has no body, and a kind added later (secret messages above all) stays unsearchable unless this
-- function is changed to include it.
--
-- A scan of one couple's messages is small enough to need no search index.
create function public.search_messages(
  p_space uuid,
  p_query text,
  p_before_at timestamptz default null,
  p_before_id uuid default null
)
returns setof public.messages
language sql
stable
security invoker
set search_path = ''
as $$
  select m.*
  from public.messages m
  where m.space_id = p_space
    and m.kind = 'text'
    and m.deleted_at is null
    and m.body is not null
    -- Two characters at least, and at most a sentence: one letter would return the whole Room.
    and char_length(private.search_text(btrim(p_query))) between 2 and 100
    and strpos(private.search_text(m.body), private.search_text(btrim(p_query))) > 0
    and (p_before_at is null or (m.created_at, m.id) < (p_before_at, p_before_id))
  order by m.created_at desc, m.id desc
  limit 30;
$$;

revoke all on function public.search_messages(uuid, text, timestamptz, uuid) from public, anon;
grant execute on function public.search_messages(uuid, text, timestamptz, uuid) to authenticated;
