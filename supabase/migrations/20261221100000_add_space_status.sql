-- MA3-32 (QA #33): a space can show a custom status (text + icon + colour tone) in place of the
-- automatic streak line. It lives on the space, so every member sees it (Realtime already
-- publishes `spaces`). The existing spaces_update policy already lets any member update a space;
-- only the column grant is needed. The streak itself is never touched by this.
alter table public.spaces
  add column status_text text,
  add column status_icon text,
  add column status_tone text;

alter table public.spaces
  add constraint spaces_status_text_length
    check (status_text is null or char_length(btrim(status_text)) between 1 and 40),
  add constraint spaces_status_icon_allowed
    check (status_icon is null or status_icon in
      ('flame', 'heart', 'star', 'sun', 'moon', 'leaf', 'trophy', 'coffee', 'ring', 'house', 'gift', 'sparkles')),
  add constraint spaces_status_tone_allowed
    check (status_tone is null or status_tone in
      ('streak', 'couple', 'primary', 'success', 'accent', 'personal')),
  -- A status is text and icon together; a tone alone means nothing. Reset clears all three.
  add constraint spaces_status_together
    check ((status_text is null) = (status_icon is null)
           and (status_tone is null or status_text is not null));

grant update (status_text, status_icon, status_tone) on public.spaces to authenticated;
