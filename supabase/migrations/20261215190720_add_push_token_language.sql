-- MA3-34: the language of the phone a push token belongs to, so the Edge Function can write
-- each push in the receiver's own language (Arabic by default).
alter table public.push_tokens
  add column language text not null default 'ar' check (language in ('ar', 'en'));
