-- MA3-322 tests: our own status stickers can be sent, an unknown one cannot, and no server pack
-- can take their 'st/' ids. One transaction that ends in ROLLBACK; every row must be ok = true.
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
  ('a status sticker is sendable',
    private.sticker_sendable(gen_random_uuid(), 'st/love-hug')),
  ('a two-word status is sendable',
    private.sticker_sendable(gen_random_uuid(), 'st/at-work-soon')),
  ('the bundled emoji still are',
    private.sticker_sendable(gen_random_uuid(), 'noto/2764')),
  ('an unknown status sticker is not',
    not private.sticker_sendable(gen_random_uuid(), 'st/nope')),
  ('no server pack can be called st', pg_temp.throws(
    $q$insert into public.sticker_packs (id, title_ar, title_en, credit) values ('st', 'x', 'x', 'x')$q$,
    'sticker_packs_id_not_status'));

select * from results;
rollback;
