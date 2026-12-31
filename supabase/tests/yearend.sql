-- The year-end (docs/YEAR_END.md). The rules under test: a partner reads nothing before the reveal
-- (but the questions), nothing is added or changed after it, a wish waits for midnight and a
-- capsule for the next year, and files follow their items.
-- The server's clock cannot be moved, so the test moves the year's own instants instead.
-- Same rules as rls_and_checkins.sql: one transaction that ends in ROLLBACK; every row of the
-- final SELECT must be ok = true.
begin;

create temp table results (name text, ok boolean);
grant all on results to public;

create function pg_temp.check_(p_name text, p_ok boolean) returns void
language sql as $$ insert into pg_temp.results values (p_name, coalesce(p_ok, false)); $$;
create function pg_temp.act(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.admin() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
end $$;
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;
create function pg_temp.sees(p_item uuid) returns boolean
language sql as $$
  select exists (select 1 from public.yearend_items where id = p_item);
$$;
create function pg_temp.sees_file(p_space uuid, p_file uuid) returns boolean
language sql as $$
  select exists (select 1 from storage.objects
    where bucket_id = 'room-yearend' and name = p_space::text || '/' || p_file::text || '.bin');
$$;
-- Moves the Room's year: p_opens / p_reveal / p_midnight relative to now. The years after it
-- follow the calendar, as in real life.
create function pg_temp.move(p_space uuid, p_opens interval, p_reveal interval, p_midnight interval)
returns void language sql as $$
  update public.yearend_years
  set opens_at = now() + p_opens, reveal_at = now() + p_reveal, midnight_at = now() + p_midnight
  where space_id = p_space;
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  a_letter constant uuid := '20000000-0000-0000-0000-000000000001';
  b_last constant uuid := gen_random_uuid();
  last_file constant uuid := gen_random_uuid();
  a_photo constant uuid := '20000000-0000-0000-0000-000000000002';
  a_photo2 constant uuid := '20000000-0000-0000-0000-000000000003';
  a_wish constant uuid := '20000000-0000-0000-0000-000000000004';
  a_capsule constant uuid := '20000000-0000-0000-0000-000000000005';
  a_question constant uuid := '20000000-0000-0000-0000-000000000006';
  b_answer constant uuid := '20000000-0000-0000-0000-000000000007';
  b_word constant uuid := '20000000-0000-0000-0000-000000000008';
  extra constant uuid := '20000000-0000-0000-0000-000000000009';
  photo_file constant uuid := '30000000-0000-0000-0000-000000000001';
  photo_file2 constant uuid := '30000000-0000-0000-0000-000000000002';
  big_file constant uuid := '30000000-0000-0000-0000-000000000003';
  a_top constant uuid := '20000000-0000-0000-0000-00000000000a';
  top_file constant uuid := '30000000-0000-0000-0000-000000000004';
  y constant integer := 2026;
  r uuid; code text; w record; answer jsonb;
begin
  -- The instants of a year in a zone (Cairo is UTC+2 in winter).
  select * into w from private.yearend_window(2026, 'Africa/Cairo');
  perform pg_temp.check_('adding opens on 18 December', w.opens_at = '2026-12-17 22:00+00');
  perform pg_temp.check_('the reveal is 11 PM on 31 December', w.reveal_at = '2026-12-31 21:00+00');
  perform pg_temp.check_('midnight is an hour later', w.midnight_at = '2026-12-31 22:00+00');

  perform pg_temp.act(a);
  r := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = r;
  perform pg_temp.check_('an unknown time zone is refused', pg_temp.throws(
    format('select public.open_yearend(%L, %L)', r, 'Mars/Base'), 'invalid_input'));
  answer := public.open_yearend(r, 'Africa/Cairo');
  perform pg_temp.check_('alone in the Room, no year is made', answer -> 'years' = '[]'::jsonb
    and answer ? 'now');
  perform pg_temp.act(b);
  perform public.join_room(code);
  perform pg_temp.act(c);
  perform pg_temp.check_('an outsider opens nothing', pg_temp.throws(
    format('select public.open_yearend(%L, %L)', r, 'Africa/Cairo'), 'not_couple'));

  -- The year is made by hand, so the test does not depend on today's date.
  perform pg_temp.admin();
  insert into public.yearend_years values
    (r, y, 'Africa/Cairo', now() - interval '1 day', now() + interval '1 day',
     now() + interval '25 hours', now());

  perform pg_temp.act(a);
  perform pg_temp.check_('a Room not switched takes nothing', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1)', r, y, a_letter, 'letter', 'x'),
    'not_switched'));
  perform pg_temp.admin();
  update public.spaces set sealed_from = now(), key_epoch = 1 where id = r;

  perform pg_temp.act(c);
  perform pg_temp.check_('an outsider adds nothing', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1)', r, y, a_letter, 'letter', 'x'),
    'not_couple'));

  perform pg_temp.act(a);
  perform pg_temp.check_('an old key is refused', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 2)', r, y, a_letter, 'letter', 'x'),
    'stale_epoch'));
  perform pg_temp.check_('no direct writes to items', pg_temp.throws(
    format('insert into public.yearend_items (id, space_id, year, author_id, kind, sealed, epoch)
            values (%L, %L, %s, %L, %L, %L, 1)', a_letter, r, y, a, 'letter', 'x'), 'permission denied'));
  perform pg_temp.check_('no direct writes to the year', pg_temp.throws(
    'update public.yearend_years set reveal_at = now()', 'permission denied'));

  perform public.save_yearend_item(r, y, a_letter, 'letter', 0, 'a-letter', 1);
  perform public.save_yearend_item(r, y, a_letter, 'letter', 0, 'a-letter-2', 1);
  perform pg_temp.check_('saving the same item replaces its words',
    (select count(*) = 1 and max(sealed) = 'a-letter-2' from public.yearend_items where id = a_letter));
  perform public.save_yearend_item(r, y, a_letter, 'letter', 0, repeat('x', 500000), 1);
  perform pg_temp.check_('a very long letter is kept whole',
    (select char_length(sealed) = 500000 from public.yearend_items where id = a_letter));
  perform pg_temp.check_('one call cannot fill the database', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, repeat(%L, 1000001), 1)',
      r, y, a_letter, 'letter', 'x'), 'invalid_input'));
  perform public.save_yearend_item(r, y, a_letter, 'letter', 0, 'a-letter-2', 1);
  perform pg_temp.check_('one letter each', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1)', r, y, extra, 'letter', 'x'),
    'taken'));
  perform pg_temp.check_('a photo needs a file', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 1, %L, 1)', r, y, a_photo, 'photo', 'x'),
    'invalid_input'));
  perform pg_temp.check_('words take no file', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1, null, %L)',
      r, y, extra, 'word', 'x', photo_file), 'invalid_input'));
  perform pg_temp.check_('a file that was not uploaded is refused', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 1, %L, 1, null, %L)',
      r, y, a_photo, 'photo', 'x', photo_file), 'no_file'));

  insert into storage.objects (bucket_id, name, owner_id, metadata) values
    ('room-yearend', r || '/' || photo_file || '.bin', a::text, '{"size": 1000}'),
    ('room-yearend', r || '/' || photo_file2 || '.bin', a::text, '{"size": 1000}'),
    ('room-yearend', r || '/' || big_file || '.bin', a::text, '{"size": 300000}');
  perform pg_temp.check_('a photo over its limit is refused', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 1, %L, 1, null, %L)',
      r, y, a_photo, 'photo', 'x', big_file), 'too_large'));
  perform pg_temp.check_('there is no thirteenth month', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 13, %L, 1, null, %L)',
      r, y, a_photo, 'photo', 'x', photo_file), 'invalid_input'));
  perform public.save_yearend_item(r, y, a_photo, 'photo', 1, 'jan', 1, null, photo_file);
  perform public.save_yearend_item(r, y, a_photo2, 'photo', 2, 'feb', 1, null, photo_file2);
  perform public.set_yearend_crown(a_photo, 1);
  perform public.set_yearend_crown(a_photo2, 1);
  perform pg_temp.check_('a crown moves to the new photo',
    (select crown is null from public.yearend_items where id = a_photo)
    and (select crown = 1 from public.yearend_items where id = a_photo2));
  insert into storage.objects (bucket_id, name, owner_id, metadata) values
    ('room-yearend', r || '/' || top_file || '.bin', a::text, '{"size": 1000}');
  perform pg_temp.check_('there is no fourth top photo', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 4, %L, 1, null, %L)',
      r, y, a_top, 'top', 'x', top_file), 'invalid_input'));
  perform public.save_yearend_item(r, y, a_top, 'top', 1, 'top', 1, null, top_file);
  perform pg_temp.check_('a separate top photo takes the crowns off',
    (select count(*) = 0 from public.yearend_items where crown is not null));
  perform pg_temp.check_('no crowning beside a separate top three', pg_temp.throws(
    format('select public.set_yearend_crown(%L, 2)', a_photo), 'has_top'));
  perform public.delete_yearend_item(a_top);
  perform public.set_yearend_crown(a_photo2, 1);
  perform public.save_yearend_item(r, y, a_wish, 'wish', 0, 'a-wish', 1);
  perform public.save_yearend_item(r, y, a_capsule, 'capsule', 0, 'a-capsule', 1);
  perform public.save_yearend_item(r, y, a_question, 'question', 1, 'a-question', 1);
  perform pg_temp.check_('I read my own', pg_temp.sees(a_letter) and pg_temp.sees(a_wish));

  -- The partner, before the reveal.
  perform pg_temp.act(b);
  perform pg_temp.check_('the partner reads the year', (select count(*) = 1 from public.yearend_years));
  perform pg_temp.check_('before the reveal the partner reads only the question',
    (select count(*) = 1 and bool_and(kind = 'question') from public.yearend_items));
  perform pg_temp.check_('and no file', not pg_temp.sees_file(r, photo_file)
    and not pg_temp.sees_file(r, photo_file2)
    and (select count(*) = 0 from storage.objects where bucket_id = 'room-yearend'));
  perform pg_temp.check_('the partner changes nothing of mine', pg_temp.throws(
    format('select public.delete_yearend_item(%L)', a_question), 'not_found')
    and pg_temp.throws(format('select public.set_yearend_crown(%L, 2)', a_photo), 'not_found')
    and pg_temp.throws(format('select public.save_yearend_item(%L, %s, %L, %L, 1, %L, 1)',
      r, y, a_question, 'question', 'mine now'), 'invalid_input'));
  perform pg_temp.check_('an answer matches its question', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 2, %L, 1, %L)',
      r, y, b_answer, 'answer', 'x', a_question), 'not_found'));
  perform public.save_yearend_item(r, y, b_answer, 'answer', 1, 'b-answer', 1, a_question);
  perform public.save_yearend_item(r, y, b_word, 'word', 0, 'b-word', 1);
  perform pg_temp.act(a);
  perform pg_temp.check_('the asker does not read the answer yet', not pg_temp.sees(b_answer)
    and not pg_temp.sees(b_word));
  perform pg_temp.check_('an answered question keeps its words', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 1, %L, 1)',
      r, y, a_question, 'question', 'other'), 'answered')
    and pg_temp.throws(format('select public.delete_yearend_item(%L)', a_question), 'answered'));
  perform pg_temp.act(c);
  perform pg_temp.check_('an outsider reads nothing',
    (select count(*) = 0 from public.yearend_items) and (select count(*) = 0 from public.yearend_years)
    and not pg_temp.sees_file(r, photo_file));

  perform pg_temp.act(a);
  perform pg_temp.check_('who sealed a capsule is not told before the reveal',
    public.open_yearend(r, 'Africa/Cairo') -> 'years' -> 0 -> 'capsules' = '[]'::jsonb);

  -- 11 PM has passed.
  perform pg_temp.admin();
  perform pg_temp.move(r, '-2 days', '-1 minute', '59 minutes');
  perform pg_temp.act(b);
  perform pg_temp.check_('at the reveal the partner reads the rest',
    pg_temp.sees(a_letter) and pg_temp.sees(a_photo) and pg_temp.sees(a_photo2));
  perform pg_temp.check_('and its files', pg_temp.sees_file(r, photo_file));
  perform pg_temp.check_('and that a capsule was sealed, not what it says',
    public.open_yearend(r, 'Africa/Cairo') -> 'years' -> 0 -> 'capsules' = jsonb_build_array(a));
  perform pg_temp.check_('but no unsaved file', not pg_temp.sees_file(r, big_file));
  perform pg_temp.check_('the wish waits for midnight', not pg_temp.sees(a_wish));
  perform pg_temp.check_('the capsule waits for next year', not pg_temp.sees(a_capsule));
  perform pg_temp.check_('nothing is added after', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1)', r, y, extra, 'goal', 'x'),
    'closed'));
  perform pg_temp.check_('the last photo needs a file', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1)', r, y, extra, 'last', 'x'),
    'invalid_input'));
  insert into storage.objects (bucket_id, name, owner_id, metadata) values
    ('room-yearend', r || '/' || last_file || '.bin', b::text, '{"size": 1000}');
  perform public.save_yearend_item(r, y, b_last, 'last', 0, 'b-last', 1, null, last_file);
  perform pg_temp.act(a);
  perform pg_temp.check_('the last photo is added after 11, and both see it at once',
    pg_temp.sees(b_last) and pg_temp.sees_file(r, last_file));
  perform pg_temp.act(b);
  perform pg_temp.check_('nothing is changed after', pg_temp.throws(
    format('select public.save_yearend_item(%L, %s, %L, %L, 0, %L, 1)', r, y, b_word, 'word', 'z'),
    'closed'));
  perform pg_temp.check_('nothing is removed after', pg_temp.throws(
    format('select public.delete_yearend_item(%L)', b_word), 'closed'));
  perform pg_temp.act(a);
  perform pg_temp.check_('no crowning after', pg_temp.throws(
    format('select public.set_yearend_crown(%L, 2)', a_photo), 'closed'));
  perform pg_temp.check_('the asker reads the answer now', pg_temp.sees(b_answer));

  -- Midnight.
  perform pg_temp.admin();
  perform pg_temp.move(r, '-3 days', '-2 hours', '-1 hour');
  perform pg_temp.act(b);
  perform pg_temp.check_('at midnight the wish opens', pg_temp.sees(a_wish));
  perform pg_temp.check_('the capsule still waits', not pg_temp.sees(a_capsule));

  -- A week after.
  perform pg_temp.admin();
  perform pg_temp.move(r, '-20 days', '-8 days', '-7 days');
  perform pg_temp.act(b);
  perform pg_temp.check_('a week later the last photo stays', pg_temp.throws(
    format('select public.delete_yearend_item(%L)', b_last), 'closed'));
  perform pg_temp.check_('and nothing is uploaded', pg_temp.throws(
    format('insert into storage.objects (bucket_id, name, owner_id) values (%L, %L, %L)',
      'room-yearend', r || '/' || gen_random_uuid() || '.bin', b), 'row-level security'));

  -- A year later. The capsule follows the calendar, so it is tried on an old year.
  perform pg_temp.admin();
  insert into public.yearend_years
    select space_id, 2024, time_zone, opens_at, reveal_at, midnight_at, created_at
    from public.yearend_years where space_id = r and year = y;
  update public.yearend_items set year = 2024 where id = a_capsule;
  perform pg_temp.act(b);
  perform pg_temp.check_('a capsule of an old year is open', pg_temp.sees(a_capsule));

  -- Signed out.
  perform pg_temp.admin();
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
  perform pg_temp.check_('signed out reads nothing', pg_temp.throws(
    'select count(*) from public.yearend_items', 'permission denied'));
  perform pg_temp.check_('signed out opens nothing', pg_temp.throws(
    format('select public.open_yearend(%L, %L)', r, 'Africa/Cairo'), 'permission denied'));
  perform pg_temp.admin();
  perform pg_temp.check_('cleanup lists only unsaved files older than a day',
    (select count(*) = 0 from public.stale_yearend_files(1000) where name like r || '/%'));
  update storage.objects set created_at = now() - interval '2 days'
  where bucket_id = 'room-yearend' and name like r || '/%';
  perform pg_temp.check_('an old unsaved file is stale',
    (select count(*) = 2 from public.stale_yearend_files()
     where name in (r || '/' || big_file || '.bin', r || '/' || top_file || '.bin'))
    and (select count(*) = 2 from public.stale_yearend_files(1000) where name like r || '/%'));
end $$;

select name, ok from results;
rollback;
