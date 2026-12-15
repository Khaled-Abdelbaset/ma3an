-- MA3-8: triggers that keep derived rows consistent.

-- 1. A profile row is created for every new auth user. Google puts the name
--    in full_name/name and the photo in avatar_url/picture; email sign-up
--    sends the name as user metadata. Falls back to the email prefix.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      ''
    ), 60),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', '')
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 2. Every space starts with one default section.
create function private.add_default_section()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sections (space_id, title, position)
  values (new.id, 'عام', 0);
  return new;
end;
$$;

create trigger on_space_created
  after insert on public.spaces
  for each row execute function private.add_default_section();

-- 3. F10: a lower target caps existing counts, and completed_at follows the
--    new target (set when count reaches it, cleared when it no longer does).
create function private.recap_checkins_on_target_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.checkins c
     set count = least(c.count, new.target),
         completed_at = case
           when least(c.count, new.target) >= new.target
             then coalesce(c.completed_at, now())
           else null
         end,
         updated_at = now()
   where c.habit_id = new.id;
  return new;
end;
$$;

create trigger on_habit_target_changed
  after update of target on public.habits
  for each row
  when (old.target is distinct from new.target)
  execute function private.recap_checkins_on_target_change();
