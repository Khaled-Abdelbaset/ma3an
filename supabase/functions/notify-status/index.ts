// Edge Function notify-status (MA3-322).
//
// Called by the database trigger `on_status_created_notify` with `{ status_id }`. It sends an
// Expo push to the other partner: a status change is a notification, not a chat message.
// Deployed with verify_jwt = false, like the other push functions, because the database calls it
// without a token. That is safe because the body is never trusted: the status is read from the
// database, must be under two minutes old, and is pushed only once (statuses.pushed_at).
//
// It follows the "mood" category: its own mute and channel, quiet hours and preview consent.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { channelFor } from '../_shared/channels.ts';
import { decidePush, type PrefRow, type QuietHours } from '../_shared/prefs.ts';
import { buildExpoPush, pushLang, shouldHideContent, type ExpoPush } from '../_shared/push.ts';
import { buildStatusPush, isFresh, parseStatusId } from './message.ts';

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
  const statusId = parseStatusId(payload);
  if (!statusId) return json({ error: 'invalid_status_id' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: status, error: statusError } = await admin
    .from('statuses')
    .select('id, space_id, user_id, preset_id, emoji, label, created_at, expires_at')
    .eq('id', statusId)
    .maybeSingle();
  if (statusError) return json({ error: 'status_lookup_failed' }, 500);
  if (!status) return json({ skipped: 'status_not_found' });
  if (!isFresh(status.created_at, Date.now())) return json({ skipped: 'not_fresh' });
  // Taken down again before this call: nothing to say.
  if (status.expires_at && Date.parse(status.expires_at) <= Date.now()) {
    return json({ skipped: 'ended' });
  }

  // First writer wins: a repeated call for the same status stops here.
  const { data: claimed, error: claimError } = await admin
    .from('statuses')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', status.id)
    .is('pushed_at', null)
    .select('id');
  if (claimError) return json({ error: 'claim_failed' }, 500);
  if (!claimed?.length) return json({ skipped: 'already_sent' });

  const { data: members } = await admin
    .from('space_members')
    .select('user_id')
    .eq('space_id', status.space_id)
    .neq('user_id', status.user_id);
  const receiver = members?.[0]?.user_id as string | undefined;
  if (!receiver) return json({ sent: 0 });

  const [tokens, sender, nickname, prefs, quiet, consent] = await Promise.all([
    admin.from('push_tokens').select('token, language').eq('user_id', receiver),
    admin.from('profiles').select('name').eq('id', status.user_id).maybeSingle(),
    admin
      .from('nicknames')
      .select('nickname')
      .eq('space_id', status.space_id)
      .eq('owner_id', receiver)
      .eq('target_user_id', status.user_id)
      .maybeSingle(),
    admin
      .from('notification_preferences')
      .select('category, space_id, enabled')
      .eq('category', 'mood')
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
    category: 'mood',
    spaceId: status.space_id,
    now: new Date(),
  });
  if (decision !== 'send') return json({ skipped: decision });

  const channel = channelFor('mood');
  // A failed consent read hides the text: the private choice is the default.
  const hideContent = shouldHideContent(channel.sensitive, consent.data?.push_previews);
  const pushes: ExpoPush[] = (tokens.data ?? []).map((row) => {
    const lang = pushLang(row.language);
    const { title, body } = buildStatusPush({
      lang,
      presetId: status.preset_id,
      emoji: status.emoji,
      label: status.label,
      nickname: nickname.data?.nickname,
      profileName: sender.data?.name,
    });
    return buildExpoPush({
      to: row.token as string,
      channelId: channel.androidId,
      lang,
      title,
      body,
      data: { spaceId: status.space_id, room: '1' },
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
