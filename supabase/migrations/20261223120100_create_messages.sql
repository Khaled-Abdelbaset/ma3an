-- MA3-178 (MS1): the messages of a couple space's room. Clients may only read; every write goes
-- through a function (send_message now; unsend and others later), so rules cannot be skipped.
--
-- The columns already carry the later stories: `kind` and `item_id` for stickers, status
-- stickers and pings (MS4-MS6), `deleted_at` for unsend (MS3). A deleted message keeps its row
-- so both phones can show "message deleted", and loses its content.
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references public.spaces (id) on delete cascade,
  -- Deleting an account removes what it sent (retention rule of the requirements).
  sender_id  uuid not null references auth.users (id) on delete cascade,
  -- Chosen by the sending phone, so a retry after a lost answer cannot send twice.
  client_id  uuid not null,
  kind       text not null default 'text'
             constraint messages_kind_allowed check (kind in ('text', 'sticker', 'status', 'ping')),
  body       text constraint messages_body_length check (body is null or char_length(body) between 1 and 4000),
  -- A sticker, status preset or ping variant id. The art and wording live in the app.
  item_id    text constraint messages_item_length check (item_id is null or char_length(item_id) between 1 and 64),
  -- clock_timestamp(), not now(): two messages of one transaction still have an order.
  created_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz,
  constraint messages_client_key unique (space_id, sender_id, client_id),
  constraint messages_content check (
    case
      when deleted_at is not null then body is null and item_id is null
      when kind = 'text' then body is not null and item_id is null
      when kind = 'status' then body is not null or item_id is not null
      else item_id is not null
    end
  )
);

-- History pages walk (created_at, id) newest first; the rate limit counts one sender's recent rows.
create index messages_space_created_idx on public.messages (space_id, created_at desc, id desc);
create index messages_sender_created_idx on public.messages (sender_id, created_at);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

create policy messages_select on public.messages
  for select to authenticated
  using (created_at >= private.room_since(space_id));
