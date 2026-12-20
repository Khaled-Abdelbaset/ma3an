-- MA3-28: mark the default section by meaning instead of by its Arabic title.
-- The trigger used to store the word 'عام' as data, so English users saw Arabic. Now the row is
-- flagged and the app shows a translated label for it (renaming a section makes it a normal one).

alter table public.sections
  add column is_default boolean not null default false;

-- Existing spaces: the first section titled 'عام' (lowest position) is the default one.
update public.sections s
   set is_default = true
  from (
    select distinct on (space_id) id
      from public.sections
     where title = 'عام'
     order by space_id, position, id
  ) d
 where s.id = d.id;

-- At most one default section per space.
create unique index sections_one_default_per_space
  on public.sections (space_id) where is_default;

-- New spaces get a flagged default section. Its stored title stays 'عام' as a fallback.
create or replace function private.add_default_section()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sections (space_id, title, position, is_default)
  values (new.id, 'عام', 0, true);
  return new;
end;
$$;

-- Renaming a default section turns it into a normal, user-named one.
create function private.clear_default_on_rename()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.is_default := false;
  return new;
end;
$$;

create trigger on_section_renamed
  before update of title on public.sections
  for each row
  when (old.title is distinct from new.title)
  execute function private.clear_default_on_rename();

-- Clients may not choose the flag: only the trigger above sets it. Insert becomes column-wise.
revoke insert on public.sections from authenticated;
grant insert (space_id, title, position) on public.sections to authenticated;
