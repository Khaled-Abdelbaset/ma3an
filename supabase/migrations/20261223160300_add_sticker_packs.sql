-- MA3-181: downloadable sticker packs, so a new pack needs no new APK. The catalog says which
-- packs exist; the files sit in the private bucket sticker-packs at <pack>/<name>.<webp|png>.
--
-- Nobody writes from the app: the owner uploads the files in the Supabase dashboard and adds the
-- rows with a migration (docs/STICKERS.md, "Add a server pack"). The catalog starts empty.
--
-- A message stores 'pack/name' (the column constraint allows '/', not ':'). Retiring a pack sets
-- `hidden`: it leaves the tray and can no longer be sent, and old messages still draw it.
-- 'noto' (bundled in the app) and 'u' (photo stickers) are taken.
create table public.sticker_packs (
  id         text primary key
             constraint sticker_packs_id check (id ~ '^[a-z0-9_-]{1,30}$' and id not in ('noto', 'u')),
  title_ar   text not null,
  title_en   text not null,
  -- Who made the art and under which licence; shown on the app's licences screen.
  credit     text not null,
  position   int not null default 0,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.pack_stickers (
  pack_id  text not null references public.sticker_packs (id) on delete cascade,
  name     text not null constraint pack_stickers_name check (name ~ '^[a-z0-9_-]{1,30}$'),
  -- A file never changes (phones keep it by its path): new art gets a new name.
  format   text not null constraint pack_stickers_format check (format in ('webp', 'png')),
  -- What a screen reader says.
  label_ar text not null,
  label_en text not null,
  position int not null default 0,
  primary key (pack_id, name)
);

alter table public.sticker_packs enable row level security;
alter table public.pack_stickers enable row level security;
revoke all on public.sticker_packs, public.pack_stickers from anon, authenticated;
grant select on public.sticker_packs, public.pack_stickers to authenticated;
create policy sticker_packs_select on public.sticker_packs for select to authenticated using (true);
create policy pack_stickers_select on public.pack_stickers for select to authenticated using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sticker-packs', 'sticker-packs', false, 102400, array['image/webp', 'image/png']);

-- Read only: there is no insert, update or delete policy, so the app cannot upload.
create policy sticker_packs_file_select on storage.objects for select to authenticated
  using (bucket_id = 'sticker-packs');

-- send_message() asks this. Now also: a sticker of a server pack that is not hidden.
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
    'noto/1f64f', 'noto/1f389', 'noto/1f525', 'noto/1f339', 'noto/1f495', 'noto/1f48b'
  ]), false)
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
