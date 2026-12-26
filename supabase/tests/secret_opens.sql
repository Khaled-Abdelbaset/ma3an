-- MA3-322 (V6-8) tests: a secret with 2 to 5 opens can be opened that many times and no more, a
-- retry costs nothing, and an app that cannot count it cannot use it up. One transaction that
-- ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
-- Runs as the owner: is the value still stored?
create function pg_temp.stored(p_secret uuid) returns boolean
language sql security definer as $$
  select exists (select 1 from private.secret_bodies where secret_id = p_secret);
$$;
create function pg_temp.has_deadline(p_secret uuid) returns boolean
language sql security definer as $$
  select deadline is not null from private.secret_bodies where secret_id = p_secret;
$$;
create function pg_temp.open_(p_secret uuid, p_open uuid)
returns table (status text, body text, opens_left integer) language sql as $$
  select status, body, opens_left
  from public.open_secret(p_secret, p_open, p_stickers => true, p_opens => true);
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  id1 constant uuid := '33333333-0000-4000-8000-000000000003';
  o1 constant uuid := '11111111-0000-4000-8000-000000000001';
  o2 constant uuid := '22222222-0000-4000-8000-000000000002';
  o3 constant uuid := '44444444-0000-4000-8000-000000000004';
  k uuid; codek text;
  s public.room_secrets; r record;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);

  perform pg_temp.act(a);
  s := public.send_secret_opens(k, id1, 3, 'text', 'three times');
  perform pg_temp.check_('send: the envelope says three opens, none used',
    s.max_opens = 3 and s.opens_used = 0 and s.seconds is null);
  perform pg_temp.check_('send: a repeat is one secret',
    (public.send_secret_opens(k, id1, 3, 'text', 'three times')).max_opens = 3
    and (select count(*) = 1 from public.room_secrets where space_id = k));
  perform pg_temp.check_('send: 1 and 6 opens are refused',
    pg_temp.throws(format('select public.send_secret_opens(%L, gen_random_uuid(), 1, ''text'', ''x'')', k), 'invalid_input')
    and pg_temp.throws(format('select public.send_secret_opens(%L, gen_random_uuid(), 6, ''text'', ''x'')', k), 'invalid_input'));
  perform pg_temp.check_('send: a sender cannot open it',
    pg_temp.throws(format('select public.open_secret(%L, gen_random_uuid(), p_opens => true)', id1), 'not_found'));

  perform pg_temp.act(b);
  perform pg_temp.check_('open: an app that cannot count it is refused',
    pg_temp.throws(format('select public.open_secret(%L, gen_random_uuid(), true, true)', id1), 'update_app'));

  select * into r from pg_temp.open_(id1, o1);
  perform pg_temp.check_('first: words, two left',
    r.status = 'open' and r.body = 'three times' and r.opens_left = 2);
  select * into r from pg_temp.open_(id1, o1);
  perform pg_temp.check_('first: a retry costs nothing', r.status = 'open' and r.opens_left = 2);
  perform public.close_secret(id1);
  perform pg_temp.check_('first: closing keeps it, with no sweep deadline',
    pg_temp.stored(id1) and not pg_temp.has_deadline(id1));
  perform pg_temp.check_('first: opened once it cannot be taken back, and is not new',
    (select opened_at is not null and opens_used = 1 from public.room_secrets where id = id1));

  select * into r from pg_temp.open_(id1, o2);
  perform pg_temp.check_('second: one left', r.status = 'open' and r.opens_left = 1);
  -- The app died without closing: the next opening is another viewing.
  select * into r from pg_temp.open_(id1, o3);
  perform pg_temp.check_('third: the last one', r.status = 'open' and r.opens_left = 0);
  perform pg_temp.check_('third: the sweep now has a deadline', pg_temp.has_deadline(id1));
  perform pg_temp.check_('fourth: refused',
    (select status = 'already_opened' and body is null from pg_temp.open_(id1, gen_random_uuid())));
  perform public.close_secret(id1);
  perform pg_temp.check_('last close removes the words',
    not pg_temp.stored(id1)
    and (select wiped_at is not null and opens_used = 3 from public.room_secrets where id = id1));
  perform pg_temp.check_('after: gone', (select status = 'gone' from pg_temp.open_(id1, o3)));

  -- The installed app's view-once secret is as before.
  perform pg_temp.act(a);
  s := public.send_secret(k, gen_random_uuid(), 'once');
  perform pg_temp.act(b);
  select * into r from public.open_secret(s.id, o1);
  perform pg_temp.check_('once: opens without the new argument', r.status = 'open' and r.body = 'once');
  perform pg_temp.check_('once: a second request is refused',
    (select status = 'already_opened' from public.open_secret(s.id, o2)));
  perform public.close_secret(s.id);
  perform pg_temp.check_('once: close removes it', not pg_temp.stored(s.id));

  -- A voice note, and the last open left without a close.
  perform pg_temp.act(a);
  s := public.send_secret_opens(k, gen_random_uuid(), 2, 'voice',
    translate(encode(convert_to('0000ftypM4A 0000', 'UTF8'), 'base64'), E'\n', ''), 2000);
  perform pg_temp.act(b);
  perform pg_temp.check_('voice: opens twice',
    s.kind = 'voice' and s.max_opens = 2
    and (select audio is not null from public.open_secret(s.id, o1, p_opens => true)));
  perform public.close_secret(s.id);
  perform public.open_secret(s.id, o2, p_opens => true);
  reset role;
  update private.secret_bodies set deadline = clock_timestamp() - interval '1 second'
  where secret_id = s.id;
  perform private.wipe_due_secrets();
  perform pg_temp.check_('voice: the sweep removes it after the last open', not pg_temp.stored(s.id));
end $$;

select * from pg_temp.results order by name;
rollback;
