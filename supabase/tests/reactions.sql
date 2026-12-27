-- MA3-10 (CP1) tests: reactions. Only through set_reaction(), only on the other person's message
-- or status in a Room, one per person and target, removable, rate limited, and cleaned up with
-- their target. Same rules as room.sql: one transaction that ends in ROLLBACK; every row of the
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
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  today constant date := (now() at time zone 'utc')::date;
  k uuid; code text;
  m1 public.messages; m2 public.messages; s public.statuses;
  pick text;
  i int;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  perform public.set_consent('mood_sharing', true);
  s := public.set_status(k, gen_random_uuid(), today, 'happy');
  m1 := public.send_message(k, gen_random_uuid(), 'one');
  m2 := public.send_message(k, gen_random_uuid(), 'two');

  -- add, change, remove
  perform pg_temp.act(a);
  perform public.set_reaction(k, 'message', m1.id, '❤️');
  perform public.set_reaction(k, 'status', s.id, '🎉');
  perform pg_temp.check_('add: on a message and on a status',
    (select count(*) = 2 from public.reactions where space_id = k and user_id = a));
  perform public.set_reaction(k, 'message', m1.id, '🌹');
  perform pg_temp.check_('change: still one row per target, with one of the wider set',
    (select count(*) = 1 and bool_and(emoji = '🌹') from public.reactions where target_id = m1.id));
  perform public.set_reaction(k, 'message', m1.id);
  perform pg_temp.check_('remove: the row stays without an emoji',
    (select count(*) = 1 and bool_and(emoji is null) from public.reactions where target_id = m1.id));
  perform public.set_reaction(k, 'message', m2.id);
  perform pg_temp.check_('remove: nothing to remove adds nothing',
    not exists (select 1 from public.reactions where target_id = m2.id));
  perform public.set_reaction(k, 'message', m1.id, '👍');

  -- what is refused
  perform pg_temp.check_('refused: an emoji outside the set', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'message', m2.id, 'hi'), 'invalid_input'));
  perform pg_temp.check_('refused: an unknown kind of target', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'habit', m2.id, '❤️'), 'invalid_input'));
  perform pg_temp.check_('refused: a target that does not exist', pg_temp.throws(
    format('select public.set_reaction(%L, %L, gen_random_uuid(), %L)', k, 'message', '❤️'), 'not_found'));
  perform pg_temp.check_('refused: the wrong kind for an id', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'status', m2.id, '❤️'), 'not_found'));
  perform pg_temp.act(b);
  perform public.set_reaction(k, 'message', m2.id, '❤️');
  perform pg_temp.check_('add: on my own message',
    (select count(*) = 1 from public.reactions where target_id = m2.id and user_id = b));
  perform public.set_reaction(k, 'message', m2.id);
  perform pg_temp.check_('refused: my own status', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'status', s.id, '❤️'), 'not_found'));
  perform pg_temp.check_('read: the partner sees my reactions',
    (select count(*) = 2 from public.reactions where space_id = k and user_id = a));

  -- outsiders
  perform pg_temp.act(c);
  perform pg_temp.check_('outsider: reads nothing', (select count(*) = 0 from public.reactions));
  perform pg_temp.check_('outsider: cannot react', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'message', m2.id, '❤️'), 'not_member'));
  perform pg_temp.check_('writes: no direct insert', pg_temp.throws(
    format('insert into public.reactions (space_id, user_id, target_type, target_id, emoji)
            values (%L, %L, %L, %L, %L)', k, c, 'message', m2.id, '❤️'), 'permission denied'));

  -- unsend
  perform pg_temp.act(b);
  perform public.unsend_message(m1.id);
  perform pg_temp.check_('unsend: the reaction goes with the message',
    (select bool_and(emoji is null) from public.reactions where target_id = m1.id));
  perform pg_temp.act(a);
  perform pg_temp.check_('unsend: no new reaction on it', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'message', m1.id, '❤️'), 'not_found'));

  -- rate limit: 20 changes a minute, and 5 were made above (add, add, change, remove, add)
  for i in 1..15 loop
    pick := case when i % 2 = 1 then '❤️' else '😂' end;
    perform public.set_reaction(k, 'message', m2.id, pick);
  end loop;
  perform pg_temp.check_('rate: the 21st change in a minute is refused', pg_temp.throws(
    format('select public.set_reaction(%L, %L, %L, %L)', k, 'message', m2.id, '🎉'), 'rate_limited'));
  perform public.set_reaction(k, 'message', m2.id, '❤️');
  perform pg_temp.check_('rate: a repeat of what is there still succeeds',
    (select emoji = '❤️' from public.reactions where target_id = m2.id and user_id = a));
end $$;

reset role;

-- a deleted target takes its reactions with it
delete from public.messages where body = 'two';
select pg_temp.check_('delete: a message takes its reactions',
  not exists (select 1 from public.reactions r
              where r.target_type = 'message'
                and not exists (select 1 from public.messages m where m.id = r.target_id)));
-- account deletion
delete from auth.users where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select pg_temp.check_('account: the other person''s reactions on a deleted status go',
  not exists (select 1 from public.reactions where target_type = 'status'));
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.check_('account: my reactions and my count go with me',
  not exists (select 1 from public.reactions)
  and not exists (select 1 from private.reaction_usage));

select pg_temp.check_('grants: anon cannot react',
  not has_function_privilege('anon', 'public.set_reaction(uuid, text, uuid, text)', 'execute'));
select pg_temp.check_('grants: clients cannot write the table or read the counts',
  not has_table_privilege('authenticated', 'public.reactions', 'insert')
  and not has_table_privilege('authenticated', 'public.reactions', 'update')
  and not has_table_privilege('authenticated', 'public.reactions', 'delete')
  and not has_table_privilege('authenticated', 'private.reaction_usage', 'select'));

-- what counts as one emoji (as src/features/reactions/emoji.test.ts)
select pg_temp.check_('emoji: takes ' || e, private.is_single_emoji(e))
from unnest(array['❤️', '☺️', '😠', '👍🏽', '👨‍👩‍👧‍👦', '👩🏽‍❤️‍💋‍👨🏿', '🏳️‍🌈', '🇪🇬', '1️⃣',
  '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '🫩']) as e;
select pg_temp.check_('emoji: refuses ' || quote_literal(e), not private.is_single_emoji(e))
from unnest(array['', 'a', '1', 'hi', 'مرحبا', ' ', '❤️❤️', '😂 ', 'a😂', '🇪', '🏽',
  E'\u200D', E'😂\n']) as e;

select name, ok from results order by ok, name;
rollback;
