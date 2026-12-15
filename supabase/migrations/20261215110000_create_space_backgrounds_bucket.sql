-- MA3-23 (F17): private Storage bucket for space background photos.
-- Files live at `<space_id>/<file>`. Access mirrors the spaces table: any member of the
-- space may read, upload and delete (spaces_update lets any member change the background),
-- everybody else gets nothing. The bucket is private; the app reads through signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'space-backgrounds',
  'space-backgrounds',
  false,
  2097152, -- 2 MB; the app resizes photos before upload (F17)
  array['image/jpeg', 'image/png', 'image/webp']
);

-- Is the first folder of a storage path the id of a space I belong to? Returns false
-- (instead of raising) when the folder is not a uuid, so a bad path is simply denied.
create function private.is_space_file_member(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      then private.is_space_member(((storage.foldername(p_name))[1])::uuid)
    else false
  end;
$$;
revoke all on function private.is_space_file_member(text) from public, anon;
grant execute on function private.is_space_file_member(text) to authenticated;

create policy space_backgrounds_select on storage.objects for select to authenticated
  using (bucket_id = 'space-backgrounds' and private.is_space_file_member(name));
create policy space_backgrounds_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'space-backgrounds' and private.is_space_file_member(name));
create policy space_backgrounds_delete on storage.objects for delete to authenticated
  using (bucket_id = 'space-backgrounds' and private.is_space_file_member(name));
