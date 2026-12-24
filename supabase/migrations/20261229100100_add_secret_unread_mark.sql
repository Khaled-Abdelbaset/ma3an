-- The Room's marks also say when a secret of my partner's is still sealed. Unlike the other two
-- this needs no "when did I last look": the mark stays until the secret is opened or taken back.
create or replace function public.room_unread(p_space uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'chat', exists (
      select 1 from public.messages m
      where m.space_id = p_space and m.sender_id <> (select auth.uid())
        and m.kind <> 'ping' and m.deleted_at is null
        and m.created_at > coalesce(
          (select o.chat_at from public.room_opened o
            where o.space_id = p_space and o.user_id = (select auth.uid())), '-infinity')
    ),
    'scheduled', exists (
      select 1 from public.scheduled_arrivals a
      where a.space_id = p_space and a.sender_id <> (select auth.uid())
        and a.delivered_at > coalesce(
          (select o.scheduled_at from public.room_opened o
            where o.space_id = p_space and o.user_id = (select auth.uid())), '-infinity')
    ),
    'secret', exists (
      select 1 from public.room_secrets s
      where s.space_id = p_space and s.sender_id <> (select auth.uid())
        and s.opened_at is null and s.wiped_at is null
    )
  );
$$;
