-- MA3-178: a sticker message stores only a short id such as 'pack/name'. The art ships inside the
-- app, so nothing is uploaded per message and a row can never carry an image or a link: the id
-- allows lower-case letters, digits, '-' and '_', with at most one '/' (its length, 1..64, is
-- already checked). The same column holds status preset and ping ids, so the rule covers them.
alter table public.messages
  add constraint messages_item_format
    check (item_id is null or item_id ~ '^[a-z0-9_-]+(/[a-z0-9_-]+)?$'),
  add constraint messages_sticker_only_id
    check (kind <> 'sticker' or body is null);
