-- MA3-322 (V7-12): stickers of the online library (na/<code points>, docs/STICKERS.md) can be
-- sent. The app builds the file's address from the id, so the server checks its shape only: an
-- id with no file draws a placeholder. Additive: everything that could be sent before still can.
-- Only plain sends ask this; a sealed message's id is inside the envelope.

-- Ids that start with 'na/' belong to the library, so no server pack may be called 'na'.
alter table public.sticker_packs
  add constraint sticker_packs_id_not_online check (id <> 'na');

create or replace function private.sticker_sendable(p_space uuid, p_item text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_item = any (array[
    'noto/2764', 'noto/1f970', 'noto/1f60d', 'noto/1f618', 'noto/1f617', 'noto/1f917',
    'noto/1f602', 'noto/1f923', 'noto/1f60a', 'noto/1f642', 'noto/1f622', 'noto/1f62d',
    'noto/1f621', 'noto/1f97a', 'noto/1f634', 'noto/1f914', 'noto/1f44d', 'noto/1f44f',
    'noto/1f64f', 'noto/1f389', 'noto/1f525', 'noto/1f339', 'noto/1f495', 'noto/1f48b',
    'st/love-hug', 'st/love-kiss', 'st/love-heart', 'st/love-flower',
    'st/miss-you-reach', 'st/miss-you-letter', 'st/miss-you-thinking', 'st/miss-you-come',
    'st/happy-yay', 'st/happy-sunshine', 'st/happy-dance', 'st/happy-balloon',
    'st/sad-tears', 'st/sad-rain', 'st/sad-hugme', 'st/sad-comfort',
    'st/angry-grumpy', 'st/angry-storm', 'st/angry-pout', 'st/angry-makeup',
    'st/waiting-hourglass', 'st/waiting-clock', 'st/waiting-phone', 'st/waiting-tea',
    'st/at-work-laptop', 'st/at-work-briefcase', 'st/at-work-busy', 'st/at-work-soon',
    'st/studying-book', 'st/studying-notes', 'st/studying-idea', 'st/studying-luck',
    'st/sleeping-zzz', 'st/sleeping-blanket', 'st/sleeping-goodnight', 'st/sleeping-together'
  ]), false)
  or coalesce(p_item ~ '^na/[0-9a-f]{2,5}(_[0-9a-f]{2,5})*$', false)
  or exists (
    select 1 from public.space_stickers s
    where s.space_id = p_space
      and 'u/' || s.id::text = p_item
      and s.deleted_at is null
      and s.created_at >= private.room_since(p_space)
  )
  or exists (
    select 1 from public.pack_stickers s
    join public.sticker_packs p on p.id = s.pack_id
    where s.pack_id || '/' || s.name = p_item and not p.hidden
  );
$$;
