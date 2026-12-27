-- The monthly sit-down (docs/SIT_DOWN_PLAN.md). The rule under test above all: a partner reads
-- nothing private and nothing not yet shown, and no side door (files, direct writes, counts in
-- the cycle row) gives it away.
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
-- How many items the caller sees in a cycle.
create function pg_temp.seen(p_cycle uuid) returns integer
language sql as $$
  select count(*)::integer from public.sit_items where cycle_id = p_cycle;
$$;
create function pg_temp.sees(p_item uuid) returns boolean
language sql as $$
  select exists (select 1 from public.sit_items where id = p_item);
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
  cy constant uuid := '10000000-0000-0000-0000-000000000001';
  cy2 constant uuid := '10000000-0000-0000-0000-000000000002';
  a_private constant uuid := '20000000-0000-0000-0000-000000000001';
  a_shared constant uuid := '20000000-0000-0000-0000-000000000002';
  a_face constant uuid := '20000000-0000-0000-0000-000000000003';
  b_private constant uuid := '20000000-0000-0000-0000-000000000004';
  b_shared constant uuid := '20000000-0000-0000-0000-000000000005';
  a_photo constant uuid := '20000000-0000-0000-0000-000000000006';
  a_thanks constant uuid := '20000000-0000-0000-0000-000000000007';
  b_thanks constant uuid := '20000000-0000-0000-0000-000000000008';
  a_letter constant uuid := '20000000-0000-0000-0000-000000000009';
  b_selfie constant uuid := '20000000-0000-0000-0000-00000000000a';
  b_unreached constant uuid := '20000000-0000-0000-0000-00000000000b';
  file constant uuid := '30000000-0000-0000-0000-000000000001';
  selfie_file constant uuid := '30000000-0000-0000-0000-000000000002';
  promise constant uuid := '40000000-0000-0000-0000-000000000001';
  today constant date := current_date;
  due constant date := current_date + 10;
  r uuid; code text; before_rev integer; n integer;
begin
  perform pg_temp.act(a);
  r := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = r;
  perform pg_temp.check_('alone in the Room, nothing can be set up', pg_temp.throws(
    format('select public.save_sit_settings(%L, 18, %L, 1)', r, 'x'), 'no_partner'));
  perform pg_temp.act(b);
  perform public.join_room(code);

  perform pg_temp.act(a);
  perform pg_temp.check_('a Room not switched takes nothing', pg_temp.throws(
    format('select public.save_sit_settings(%L, 18, %L, 1)', r, 'x'), 'not_switched'));
  perform pg_temp.admin();
  update public.spaces set sealed_from = now(), key_epoch = 1 where id = r;

  perform pg_temp.act(a);
  perform pg_temp.check_('a cycle needs the settings', pg_temp.throws(
    format('select public.open_sit_cycle(%L, %L, %L)', r, cy, due), 'not_set_up'));
  perform pg_temp.check_('an old key is refused', pg_temp.throws(
    format('select public.save_sit_settings(%L, 18, %L, 2)', r, 'x'), 'stale_epoch'));
  perform public.save_sit_settings(r, 18, 'sealed-title', 1);
  perform public.open_sit_cycle(r, cy, due);
  perform pg_temp.check_('a second opening gives the same cycle',
    (public.open_sit_cycle(r, cy2, due)).id = cy);

  perform pg_temp.act(b);
  perform pg_temp.check_('the partner reads the settings and the cycle',
    (select day_of_month = 18 from public.sit_settings where space_id = r)
    and (select count(*) = 1 from public.sit_cycles where space_id = r));

  -- Outsiders.
  perform pg_temp.act(c);
  perform pg_temp.check_('an outsider reads nothing',
    (select count(*) = 0 from public.sit_settings) and (select count(*) = 0 from public.sit_cycles));
  perform pg_temp.check_('an outsider adds nothing', pg_temp.throws(
    format('select public.add_sit_item(%L, %L, %L, %L, true, %L, 1)', r, a_private, 'note', today, 'x'),
    'not_couple'));

  perform pg_temp.act(a);
  perform pg_temp.check_('no direct writes to items', pg_temp.throws(
    format('insert into public.sit_items (id, cycle_id, space_id, author_id, slot, day, sealed, epoch)
            values (%L, %L, %L, %L, %L, %L, %L, 1)', a_private, cy, r, a, 'note', today, 'x'),
    'permission denied'));
  perform pg_temp.check_('no direct writes to the cycle', pg_temp.throws(
    format('update public.sit_cycles set started_at = now() where id = %L', cy), 'permission denied'));

  select rev into before_rev from public.sit_cycles where id = cy;
  perform public.add_sit_item(r, a_private, 'note', today, false, 'a-private', 1);
  perform public.add_sit_item(r, a_shared, 'note', today, true, 'a-shared', 1);
  perform public.add_sit_item(r, a_face, 'face', today, false, 'a-face', 1);
  perform pg_temp.check_('a retry is one item',
    (public.add_sit_item(r, a_shared, 'note', today, true, 'a-shared', 1)).id = a_shared
    and pg_temp.seen(cy) = 3);
  perform pg_temp.check_('adding moves nothing the partner can watch',
    (select rev = before_rev from public.sit_cycles where id = cy));
  perform pg_temp.check_('thanks waits for the sit-down', pg_temp.throws(
    format('select public.add_sit_item(%L, %L, %L, %L, true, %L, 1)', r, a_thanks, 'thanks', today, 'x'),
    'not_started'));
  perform pg_temp.check_('a face takes no file', pg_temp.throws(
    format('select public.add_sit_item(%L, %L, %L, %L, false, %L, 1, %L, %L)',
           r, a_photo, 'face', today, 'x', file, 'photo'), 'invalid_input'));
  perform pg_temp.check_('a file that was never uploaded', pg_temp.throws(
    format('select public.add_sit_item(%L, %L, %L, %L, false, %L, 1, %L, %L)',
           r, a_photo, 'note', today, 'x', file, 'photo'), 'no_file'));
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('room-sitdown', r || '/' || file || '.bin', a::text, '{"size": 1000}');
  perform public.add_sit_item(r, a_photo, 'note', today, false, 'a-photo', 1, file, 'photo');

  -- A second face of the same day replaces the first.
  perform public.add_sit_item(r, '20000000-0000-0000-0000-0000000000ff', 'face', today, false, 'again', 1);
  perform pg_temp.check_('one face a day',
    (select count(*) = 1 from public.sit_items where cycle_id = cy and slot = 'face')
    and not pg_temp.sees(a_face));

  perform pg_temp.act(b);
  perform pg_temp.check_('THE PARTNER SEES NOTHING before the day, shared or not', pg_temp.seen(cy) = 0);
  perform pg_temp.check_('nor the file of a private photo',
    (select count(*) = 0 from storage.objects where bucket_id = 'room-sitdown'));
  perform pg_temp.check_('the partner cannot edit it', pg_temp.throws(
    format('select public.edit_sit_item(%L, true, %L, 1)', a_private, 'x'), 'not_found'));
  perform public.delete_sit_item(a_private);
  perform pg_temp.act(a);
  perform pg_temp.check_('and cannot delete it', pg_temp.sees(a_private));
  perform public.edit_sit_item(a_private, false, 'a-private-2', 1);
  perform pg_temp.check_('its owner edits it while unseen',
    (select sealed = 'a-private-2' from public.sit_items where id = a_private));

  perform pg_temp.act(b);
  perform public.add_sit_item(r, b_private, 'note', today, false, 'b-private', 1);
  perform public.add_sit_item(r, b_shared, 'note', today, true, 'b-shared', 1);
  perform public.add_sit_item(r, b_unreached, 'note', today, true, 'b-unreached', 1);
  perform public.move_sit_day(cy, today);
  perform pg_temp.check_('either moves this month only, and the usual day stays',
    (select planned_day = today and due_day = due and moved_by = b from public.sit_cycles where id = cy));
  perform pg_temp.check_('no card before the start', pg_temp.throws(
    format('select public.show_sit_card(%L, %L)', cy, b_shared), 'not_started'));

  -- The sit-down.
  perform public.start_sit(cy);
  perform pg_temp.check_('the starter has the first turn',
    (select turn = b and started_by = b from public.sit_cycles where id = cy));
  perform pg_temp.check_('cards wait for both thank-yous', pg_temp.throws(
    format('select public.show_sit_card(%L, %L)', cy, b_shared), 'thanks_first'));
  perform public.add_sit_item(r, b_thanks, 'thanks', today, true, 'thanks-b', 1);
  perform pg_temp.act(a);
  perform pg_temp.check_('a thank-you is read at once', pg_temp.sees(b_thanks) and pg_temp.seen(cy) = 5);
  perform pg_temp.check_('and still nothing else of theirs', not pg_temp.sees(b_private) and not pg_temp.sees(b_shared));
  perform public.add_sit_item(r, a_thanks, 'thanks', today, true, 'thanks-a', 1);
  perform pg_temp.check_('one thank-you each', pg_temp.throws(
    format('select public.add_sit_item(%L, %L, %L, %L, true, %L, 1)',
           r, '20000000-0000-0000-0000-0000000000fe', 'thanks', today, 'x'), 'invalid_input'));
  perform pg_temp.check_('not my turn', pg_temp.throws(
    format('select public.show_sit_card(%L, %L)', cy, a_shared), 'not_your_turn'));

  perform pg_temp.act(b);
  perform pg_temp.check_('nobody opens the other''s card', pg_temp.throws(
    format('select public.show_sit_card(%L, %L)', cy, a_private), 'not_found'));
  perform public.show_sit_card(cy, b_private);
  perform pg_temp.check_('a shown card passes the turn',
    (select card_id = b_private and turn = a from public.sit_cycles where id = cy));
  perform pg_temp.act(a);
  perform pg_temp.check_('a private card shown is read, and only it',
    pg_temp.sees(b_private) and not pg_temp.sees(b_shared));
  perform pg_temp.check_('one card at a time', pg_temp.throws(
    format('select public.show_sit_card(%L, %L)', cy, a_shared), 'card_open'));
  perform public.settle_sit_card(cy, b_private, 'later');
  perform pg_temp.check_('set aside, it stays shown',
    (select card_id is null from public.sit_cycles where id = cy)
    and (select later_at is not null from public.sit_items where id = b_private));
  perform public.settle_sit_card(cy, b_private, 'later');

  perform public.show_sit_card(cy, a_shared);
  perform pg_temp.check_('a promise needs one of the two', pg_temp.throws(
    format('select public.settle_sit_card(%L, %L, %L, %L, %L, %L, 1)', cy, a_shared, 'promise', promise, c, 'p'),
    'invalid_input'));
  perform pg_temp.act(b);
  perform public.settle_sit_card(cy, a_shared, 'promise', promise, null, 'sealed-promise', 1);
  perform pg_temp.check_('both read the promise',
    (select owner_id is null and done_at is null from public.sit_promises where id = promise));

  perform public.pass_sit_turn(cy, true);
  perform pg_temp.check_('when one has nothing left, the other goes on',
    (select turn = a from public.sit_cycles where id = cy));
  perform pg_temp.act(a);
  perform public.show_sit_card(cy, a_photo);
  perform pg_temp.check_('and keeps the turn', (select turn = a from public.sit_cycles where id = cy));
  perform pg_temp.act(b);
  perform pg_temp.check_('a shown photo can be downloaded',
    (select count(*) = 1 from storage.objects where bucket_id = 'room-sitdown'));
  perform public.settle_sit_card(cy, a_photo, 'talked');
  perform public.show_sit_card(cy, b_private);
  perform pg_temp.check_('either brings back a card set aside',
    (select card_id = b_private from public.sit_cycles where id = cy)
    and (select later_at is null from public.sit_items where id = b_private));
  perform public.settle_sit_card(cy, b_private, 'talked');
  perform pg_temp.check_('a shown item cannot be taken back', pg_temp.throws(
    format('select public.delete_sit_item(%L)', b_private), 'already_shown'));
  perform pg_temp.check_('nor edited', pg_temp.throws(
    format('select public.edit_sit_item(%L, false, %L, 1)', b_private, 'x'), 'already_shown'));
  perform public.pass_sit_turn(cy, false);
  perform pg_temp.check_('one who has a card after all comes back',
    (select not b = any (done_users) and turn = a from public.sit_cycles where id = cy));

  perform pg_temp.act(a);
  perform public.add_sit_item(r, a_letter, 'letter', today, true, 'letter-a', 1);
  perform pg_temp.check_('a letter is never "shared"',
    (select not shared and shown_at is null from public.sit_items where id = a_letter));
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('room-sitdown', r || '/' || selfie_file || '.bin', a::text, '{"size": 1000}');
  perform public.add_sit_item(r, b_selfie, 'selfie', today, false, 'selfie', 1, selfie_file, 'photo');

  perform public.end_sit(cy, cy2, today + 30);
  perform public.end_sit(cy, cy2, today + 30);
  perform pg_temp.check_('the end opens one next cycle',
    (select count(*) = 1 from public.sit_cycles where space_id = r and ended_at is null)
    and (select ended_at is not null and turn is null from public.sit_cycles where id = cy));

  perform pg_temp.act(b);
  perform pg_temp.check_('after the end, what was shared and never reached is read',
    pg_temp.sees(b_unreached));
  perform pg_temp.check_('shared notes of the other too',
    pg_temp.sees(a_shared) and pg_temp.sees(a_photo));
  perform pg_temp.check_('A PRIVATE ITEM NEVER SHOWN STAYS PRIVATE, also after the end',
    not pg_temp.sees(a_private));
  perform pg_temp.check_('a face never shown too',
    (select count(*) = 0 from public.sit_items where cycle_id = cy and author_id = a and slot = 'face'));
  perform pg_temp.check_('the letter is still sealed', not pg_temp.sees(a_letter));
  perform pg_temp.act(a);
  perform pg_temp.check_('an ended month takes no edits', pg_temp.throws(
    format('select public.edit_sit_item(%L, true, %L, 1)', a_private, 'x'), 'not_found'));
  perform public.set_sit_promise_done(promise, true);
  perform pg_temp.check_('done is kept with who said it',
    (select done_at is not null and done_by = a from public.sit_promises where id = promise));
  perform public.start_sit(cy2);
  perform pg_temp.act(b);
  perform pg_temp.check_('the letter opens at the next sit-down', pg_temp.sees(a_letter));

  -- A new partner sees nothing from before.
  perform public.leave_space(r);
  perform pg_temp.act(c);
  perform public.join_room(code);
  -- One transaction has one now(): give the join the real time, as a later call would have.
  perform pg_temp.admin();
  update public.space_members set joined_at = clock_timestamp() where space_id = r and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('a newcomer sees no items, cycles or promises',
    (select count(*) = 0 from public.sit_items)
    and (select count(*) = 0 from public.sit_cycles)
    and (select count(*) = 0 from public.sit_promises));
  perform pg_temp.check_('nor any file',
    (select count(*) = 0 from storage.objects where bucket_id = 'room-sitdown'));

  perform pg_temp.admin();
  perform pg_temp.check_('old files are kept while an item carries them',
    (select count(*) = 0 from public.stale_sit_files()));
  select count(*) into n from pg_publication_tables
  where pubname = 'supabase_realtime' and tablename = 'sit_items';
  perform pg_temp.check_('items never travel over Realtime', n = 0);
  perform pg_temp.check_('functions are not for anon',
    not has_function_privilege('anon', 'public.add_sit_item(uuid, uuid, text, date, boolean, text, integer, uuid, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.stale_sit_files(integer)', 'execute'));
end $$;

select name, ok from results order by ok, name;
rollback;
