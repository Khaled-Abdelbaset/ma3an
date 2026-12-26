// Edge Function notify-ping (MA3-183, MS6).
//
// Called by the database trigger `on_ping_created_notify` with `{ ping_id }`. It sends an Expo
// push to the receiver of that ping, on the channel of its kind. Deployed with verify_jwt = false,
// like the other push functions, because the database calls it without a token. That is safe
// because the body is never trusted: the ping is read from the database, must be under two
// minutes old, and is pushed only once (pings.pushed_at).
//
// A muted "ping" category or quiet hours suppress the push, never the ping itself. A ping carries
// no private content, so there is no preview setting to honour.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { pingChannelId, soundChannelId } from '../_shared/channels.ts';
import { decidePush, type PrefRow, type QuietHours } from '../_shared/prefs.ts';
import { buildExpoPush, pushLang, type ExpoPush } from '../_shared/push.ts';
import { buildPingPush, isFresh, parsePingId, pingPushData, type PingKind } from './message.ts';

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
  const pingId = parsePingId(payload);
  if (!pingId) return json({ error: 'invalid_ping_id' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: ping, error: pingError } = await admin
    .from('pings')
    .select('id, space_id, sender_id, receiver_id, kind, created_at')
    .eq('id', pingId)
    .maybeSingle();
  if (pingError) return json({ error: 'ping_lookup_failed' }, 500);
  if (!ping) return json({ skipped: 'ping_not_found' });
  if (!isFresh(ping.created_at, Date.now())) return json({ skipped: 'not_fresh' });

  // First writer wins: a repeated call for the same ping stops here.
  const { data: claimed, error: claimError } = await admin
    .from('pings')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', ping.id)
    .is('pushed_at', null)
    .select('id');
  if (claimError) return json({ error: 'claim_failed' }, 500);
  if (!claimed?.length) return json({ skipped: 'already_sent' });

  const receiver = ping.receiver_id as string;
  const [member, tokens, sender, nickname, prefs, quiet] = await Promise.all([
    // The receiver may have left between the ping and this call.
    admin
      .from('space_members')
      .select('user_id')
      .eq('space_id', ping.space_id)
      .eq('user_id', receiver)
      .maybeSingle(),
    admin.from('push_tokens').select('*').eq('user_id', receiver),
    admin.from('profiles').select('name').eq('id', ping.sender_id).maybeSingle(),
    admin
      .from('nicknames')
      .select('nickname')
      .eq('space_id', ping.space_id)
      .eq('owner_id', receiver)
      .eq('target_user_id', ping.sender_id)
      .maybeSingle(),
    admin
      .from('notification_preferences')
      .select('category, space_id, enabled')
      .eq('category', 'ping')
      .eq('user_id', receiver),
    admin
      .from('notification_quiet_hours')
      .select('enabled, start_minute, end_minute, timezone')
      .eq('user_id', receiver)
      .maybeSingle(),
  ]);
  if (!member.data) return json({ skipped: 'not_member' });
  // A failed read must not turn into "everyone is on": better a missing push than ignoring a mute.
  if (prefs.error || quiet.error) return json({ error: 'preferences_lookup_failed' }, 500);

  const decision = decidePush({
    prefs: (prefs.data ?? []) as PrefRow[],
    quiet: quiet.data as QuietHours | null,
    category: 'ping',
    spaceId: ping.space_id,
    now: new Date(),
  });
  if (decision !== 'send') return json({ skipped: decision });

  const kind = ping.kind as PingKind;
  const pushes: ExpoPush[] = (tokens.data ?? []).map((row) => {
    const lang = pushLang(row.language);
    const { title, body } = buildPingPush({
      lang,
      kind,
      nickname: nickname.data?.nickname,
      profileName: sender.data?.name,
    });
    return buildExpoPush({
      to: row.token as string,
      channelId: soundChannelId(pingChannelId(kind), row),
      lang,
      title,
      body,
      data: pingPushData(ping.space_id, kind),
      priority: 'high',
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
