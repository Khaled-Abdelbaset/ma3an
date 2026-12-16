-- MA3-271 (B3): private Storage bucket for profile photos chosen in the app.
-- Files live at `<user_id>/<file>`. Only the owner may upload, replace or delete in their own
-- folder. Reading is for the owner and for people who share a space with them (the same people
-- who can read the profile row). The bucket is private; the app reads through signed URLs.
-- `profiles.avatar_url` holds either the Google photo link or a path inside this bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  1048576, -- 1 MB; the app resizes the photo before upload
  array['image/jpeg', 'image/png', 'image/webp']
);

-- The user id in the first folder of a storage path, or null when it is not a uuid
-- (a bad path is then simply denied instead of raising).
create function private.avatar_folder_user(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      then ((storage.foldername(p_name))[1])::uuid
    else null
  end;
$$;
revoke all on function private.avatar_folder_user(text) from public, anon;
grant execute on function private.avatar_folder_user(text) to authenticated;

create policy avatars_select on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and private.avatar_folder_user(name) is not null
    and (
      private.avatar_folder_user(name) = (select auth.uid())
      or private.shares_space_with(private.avatar_folder_user(name))
    )
  );
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and private.avatar_folder_user(name) = (select auth.uid()));
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and private.avatar_folder_user(name) = (select auth.uid()));
