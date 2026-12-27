-- MA3-322 (V7-12) tests: a sticker of the online library can be sent, a badly shaped id cannot,
-- and no server pack can take the 'na/' ids. One transaction that ends in ROLLBACK; every row
-- must be ok = true.
begin;

create temp table results (name text, ok boolean);

create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;

insert into results values
  ('an online sticker is sendable',
    private.sticker_sendable(gen_random_uuid(), 'na/1f600')),
  ('one made of several code points is',
    private.sticker_sendable(gen_random_uuid(), 'na/2764_fe0f')),
  ('a name that is not code points is not',
    not private.sticker_sendable(gen_random_uuid(), 'na/nope')),
  ('a path is not',
    not private.sticker_sendable(gen_random_uuid(), 'na/1f600/x')),
  ('the bundled stickers still are',
    private.sticker_sendable(gen_random_uuid(), 'noto/2764')
    and private.sticker_sendable(gen_random_uuid(), 'st/love-hug')),
  ('no server pack can be called na', pg_temp.throws(
    $q$insert into public.sticker_packs (id, title_ar, title_en, credit) values ('na', 'x', 'x', 'x')$q$,
    'sticker_packs_id_not_online'));

select * from results;
rollback;
