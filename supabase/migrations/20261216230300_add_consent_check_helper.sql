-- MA3-172 (X9): the check other functions call before they show something about a person to
-- someone else, e.g. `private.has_consent(partner_id, 'mood_sharing')`. A person with no row, or
-- an unknown flag, has not consented. Lives in `private` (not exposed by the API) so a client
-- cannot probe someone else's choices.
create function private.has_consent(p_user uuid, p_flag text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case p_flag
        when 'presence_visible' then c.presence_visible
        when 'read_receipts' then c.read_receipts
        when 'push_previews' then c.push_previews
        when 'mood_sharing' then c.mood_sharing
        when 'photo_sharing' then c.photo_sharing
      end
     from public.profile_consents c where c.user_id = p_user),
    false);
$$;

revoke all on function private.has_consent(uuid, text) from public, anon, authenticated;
