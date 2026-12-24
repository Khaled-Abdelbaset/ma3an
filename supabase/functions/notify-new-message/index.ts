// Edge Function notify-new-message (MA3-179, M2).
//
// Called by the database trigger `on_message_created_notify` with `{ message_id }`, and by
// `on_scheduled_arrival_notify` with `{ scheduled_id }` (an arrived scheduled message, which is
// not a chat message: its push opens the scheduled messages screen), and by `on_room_secret_notify`
// with `{ secret_id }` (a secret message: its push opens that one over the Room home). It sends an
// Expo push to the OTHER partner of the couple space. Deployed with verify_jwt = false, like
// notify-new-habit, because the database calls it without a token. That is safe because the body
// is never trusted: the message is read from the database, must be under two minutes old, and is
// pushed only once (public.message_push_log).
//
// Privacy (MA3-168, MA3-172): no push when the receiver switched the "message" category off or is
// in quiet hours. The text of the message is in the push only when the RECEIVER turned message
// previews on (consent `push_previews`, off by default); otherwise the push says only that there
// is something new. The routing data carries the space id, never the text.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { channelFor } from '../_shared/channels.ts';
import { decidePush, type PrefRow, type QuietHours } from '../_shared/prefs.ts';
import { buildExpoPush, pushLang, shouldHideContent, type ExpoPush } from '../_shared/push.ts';
import {
  buildMessageData,
  buildMessagePush,
  isFresh,
  parseMessageId,
  parseScheduledId,
  parseSecretId,
} from './message.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const messageId = parseMessageId(payload);
  const scheduledId = parseScheduledId(payload);
  const secretId = parseSecretId(payload);
  if (!messageId && !scheduledId && !secretId) return json({ error: 'invalid_message_id' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // What is pushed, and first writer wins: a repeated call for the same one stops here.
  let message: {
    space_id: string;
    sender_id: string;
    kind: string;
    body: string | null;
  };
  if (scheduledId) {
    const { data: claimed, error } = await admin
      .from('scheduled_arrivals')
      .update({ pushed_at: new Date().toISOString() })
      .eq('id', scheduledId)
      .is('pushed_at', null)
      .select('space_id, sender_id, body, delivered_at')
      .maybeSingle();
    if (error) return json({ error: 'message_lookup_failed' }, 500);
    if (!claimed) return json({ skipped: 'not_found_or_already_sent' });
    if (!isFresh(claimed.delivered_at, Date.now())) return json({ skipped: 'not_fresh' });
    message = { ...claimed, kind: 'text' };
  } else if (secretId) {
    // The words are never read here. Opened or taken back meanwhile: nothing to announce.
    const { data: claimed, error } = await admin
      .from('room_secrets')
      .update({ pushed_at: new Date().toISOString() })
      .eq('id', secretId)
      .is('pushed_at', null)
      .is('opened_at', null)
      .is('wiped_at', null)
      .select('space_id, sender_id, sent_at')
      .maybeSingle();
    if (error) return json({ error: 'message_lookup_failed' }, 500);
    if (!claimed) return json({ skipped: 'not_found_or_already_sent' });
    if (!isFresh(claimed.sent_at, Date.now())) return json({ skipped: 'not_fresh' });
    message = {
      space_id: claimed.space_id,
      sender_id: claimed.sender_id,
      kind: 'secret',
      body: null,
    };
  } else {
    const { data: found, error: messageError } = await admin
      .from('messages')
      .select('id, space_id, sender_id, kind, body, created_at, deleted_at')
      .eq('id', messageId)
      .maybeSingle();
    if (messageError) return json({ error: 'message_lookup_failed' }, 500);
    if (!found || found.deleted_at) return json({ skipped: 'message_not_found' });
    if (!isFresh(found.created_at, Date.now())) return json({ skipped: 'not_fresh' });
    const { error: logError } = await admin
      .from('message_push_log')
      .insert({ message_id: found.id });
    if (logError) {
      return json({ skipped: logError.code === '23505' ? 'already_sent' : 'log_failed' });
    }
    message = found;
  }

  const { data: members } = await admin
    .from('space_members')
    .select('user_id')
    .eq('space_id', message.space_id)
    .neq('user_id', message.sender_id);
  const receiver = members?.[0]?.user_id as string | undefined;
  if (!receiver) return json({ sent: 0 });

  const [tokens, sender, nickname, prefs, quiet, consent] = await Promise.all([
    admin.from('push_tokens').select('token, language').eq('user_id', receiver),
    admin.from('profiles').select('name').eq('id', message.sender_id).maybeSingle(),
    admin
      .from('nicknames')
      .select('nickname')
      .eq('space_id', message.space_id)
      .eq('owner_id', receiver)
      .eq('target_user_id', message.sender_id)
      .maybeSingle(),
    admin
      .from('notification_preferences')
      .select('category, space_id, enabled')
      .eq('category', 'message')
      .eq('user_id', receiver),
    admin
      .from('notification_quiet_hours')
      .select('enabled, start_minute, end_minute, timezone')
      .eq('user_id', receiver)
      .maybeSingle(),
    admin.from('profile_consents').select('push_previews').eq('user_id', receiver).maybeSingle(),
  ]);
  // A failed read must not turn into "everyone is on": better a missing push than ignoring a mute.
  if (prefs.error || quiet.error) return json({ error: 'preferences_lookup_failed' }, 500);

  const decision = decidePush({
    prefs: (prefs.data ?? []) as PrefRow[],
    quiet: quiet.data as QuietHours | null,
    category: 'message',
    spaceId: message.space_id,
    now: new Date(),
  });
  if (decision !== 'send') return json({ skipped: decision });

  const channel = channelFor('message');
  // A failed consent read hides the text: the private choice is the default.
  const hideContent = shouldHideContent(channel.sensitive, consent.data?.push_previews);
  const pushes: ExpoPush[] = (tokens.data ?? []).map((row) => {
    const lang = pushLang(row.language);
    const { title, body } = buildMessagePush({
      lang,
      nickname: nickname.data?.nickname,
      profileName: sender.data?.name,
      body: message.body,
      kind: message.kind,
    });
    return buildExpoPush({
      to: row.token as string,
      channelId: channel.androidId,
      lang,
      title,
      body,
      data: buildMessageData(message.space_id, { scheduledId, secretId }),
      hideContent,
    });
  });
  if (pushes.length === 0) return json({ sent: 0 });

  const response = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(pushes),
  });
  if (!response.ok) {
    console.error('expo push failed', response.status, await response.text());
    return json({ sent: 0, error: 'push_failed' }, 502);
  }
  const result = (await response.json()) as {
    data?: { status: string; details?: { error?: string } }[];
  };
  let sent = 0;
  const dead: string[] = [];
  (result.data ?? []).forEach((ticket, i) => {
    if (ticket.status === 'ok') sent++;
    else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(pushes[i].to);
    else console.error('expo ticket error', ticket.details?.error);
  });
  // The phone no longer has the app: forget its token so it is not tried again.
  if (dead.length > 0) await admin.from('push_tokens').delete().in('token', dead);

  return json({ sent, removed: dead.length });
});
