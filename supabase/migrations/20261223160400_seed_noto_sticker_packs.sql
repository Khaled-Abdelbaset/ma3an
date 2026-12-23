-- MA3-181: the first server packs (owner approved 2026-12-23). The files are
-- assets/stickers/noto-u<code>.png, uploaded unchanged to sticker-packs/<pack>/ by
-- scripts/upload-sticker-packs.js. Upload first, then apply this: until a file is there its
-- sticker shows a placeholder.
insert into public.sticker_packs (id, title_ar, title_en, credit, position) values
  ('hearts', 'قلوب', 'Hearts', 'Noto Emoji © Google LLC. Apache License 2.0 (project README); repository LICENSE: SIL OFL 1.1', 1),
  ('food', 'أكل وشرب', 'Food and drink', 'Noto Emoji © Google LLC. Apache License 2.0 (project README); repository LICENSE: SIL OFL 1.1', 2),
  ('animals', 'حيوانات', 'Animals', 'Noto Emoji © Google LLC. Apache License 2.0 (project README); repository LICENSE: SIL OFL 1.1', 3);

insert into public.pack_stickers (pack_id, name, format, label_ar, label_en, position) values
  ('hearts', 'noto-u1f496', 'png', 'قلب لامع', 'Sparkling heart', 1),
  ('hearts', 'noto-u1f49e', 'png', 'قلبان يدوران', 'Revolving hearts', 2),
  ('hearts', 'noto-u1f498', 'png', 'قلب بسهم', 'Heart with arrow', 3),
  ('hearts', 'noto-u1f49d', 'png', 'قلب بشريطة', 'Heart with ribbon', 4),
  ('hearts', 'noto-u1f493', 'png', 'قلب ينبض', 'Beating heart', 5),
  ('hearts', 'noto-u1f49b', 'png', 'قلب أصفر', 'Yellow heart', 6),
  ('hearts', 'noto-u1f49a', 'png', 'قلب أخضر', 'Green heart', 7),
  ('hearts', 'noto-u1f499', 'png', 'قلب أزرق', 'Blue heart', 8),
  ('food', 'noto-u2615', 'png', 'قهوة', 'Coffee', 1),
  ('food', 'noto-u1f355', 'png', 'بيتزا', 'Pizza', 2),
  ('food', 'noto-u1f354', 'png', 'برجر', 'Burger', 3),
  ('food', 'noto-u1f370', 'png', 'قطعة كيك', 'Cake', 4),
  ('food', 'noto-u1f36b', 'png', 'شوكولاتة', 'Chocolate', 5),
  ('food', 'noto-u1f366', 'png', 'آيس كريم', 'Ice cream', 6),
  ('food', 'noto-u1f353', 'png', 'فراولة', 'Strawberry', 7),
  ('food', 'noto-u1f375', 'png', 'شاي', 'Tea', 8),
  ('animals', 'noto-u1f431', 'png', 'قطة', 'Cat', 1),
  ('animals', 'noto-u1f436', 'png', 'كلب', 'Dog', 2),
  ('animals', 'noto-u1f43c', 'png', 'باندا', 'Panda', 3),
  ('animals', 'noto-u1f430', 'png', 'أرنب', 'Rabbit', 4),
  ('animals', 'noto-u1f43b', 'png', 'دب', 'Bear', 5),
  ('animals', 'noto-u1f428', 'png', 'كوالا', 'Koala', 6),
  ('animals', 'noto-u1f427', 'png', 'بطريق', 'Penguin', 7),
  ('animals', 'noto-u1f98b', 'png', 'فراشة', 'Butterfly', 8);
