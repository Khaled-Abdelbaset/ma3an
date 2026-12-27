// Edge Function notify-sit-down (MA3-322, docs/SIT_DOWN_PLAN.md).
//
// Called by the database trigger `on_sit_cycle_notify` with `{ cycle_id, event }`: the sit-down's
// day was moved, or it started. It tells the other person, without any content.
// Deployed with verify_jwt = false, like the other push functions. The body is never trusted: the
// cycle is read from the database, the event must be under two minutes old, and is pushed once.
//
// It follows the "message" category: its mute, its channel and quiet hours.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { channelFor, soundChannelId } from '../_shared/channels.ts';
import { decidePush, type PrefRow, type QuietHours } from '../_shared/prefs.ts';
import { buildExpoPush, pushLang, type ExpoPush } from '../_shared/push.ts';
import { buildSitPush, isFresh, parseSitCall } from './message.ts';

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
  const call = parseSitCall(payload);
  if (!call) return json({ error: 'invalid_input' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: cycle, error: cycleError } = await admin
    .from('sit_cycles')
    .select('id, space_id, planned_day, moved_by, moved_at, started_by, started_at, ended_at')
    .eq('id', call.cycleId)
    .maybeSingle();
  if (cycleError) return json({ error: 'cycle_lookup_failed' }, 500);
  if (!cycle) return json({ skipped: 'cycle_not_found' });
  const moved = call.event === 'moved';
  const from = (moved ? cycle.moved_by : cycle.started_by) as string | null;
  if (!from || cycle.ended_at) return json({ skipped: 'nothing_to_say' });
  if (!isFresh(moved ? cycle.moved_at : cycle.started_at, Date.now())) {
    return json({ skipped: 'not_fresh' });
  }

  // First writer wins: a repeated call for the same move or start stops here.
  const claim = moved
    ? admin
        .from('sit_cycles')
        .update({ pushed_day: cycle.planned_day })
        .eq('id', cycle.id)
        .is('pushed_day', null)
    : admin
        .from('sit_cycles')
        .update({ start_pushed_at: new Date().toISOString() })
        .eq('id', cycle.id)
        .is('start_pushed_at', null);
  const { data: claimed, error: claimError } = await claim.select('id');
  if (claimError) return json({ error: 'claim_failed' }, 500);
  if (!claimed?.length) return json({ skipped: 'already_sent' });

  const { data: members } = await admin
    .from('space_members')
    .select('user_id')
    .eq('space_id', cycle.space_id)
    .neq('user_id', from);
  const receiver = members?.[0]?.user_id as string | undefined;
  if (!receiver) return json({ sent: 0 });

  const [tokens, sender, nickname, prefs, quiet] = await Promise.all([
    admin.from('push_tokens').select('*').eq('user_id', receiver),
    admin.from('profiles').select('name').eq('id', from).maybeSingle(),
    admin
      .from('nicknames')
      .select('nickname')
      .eq('space_id', cycle.space_id)
      .eq('owner_id', receiver)
      .eq('target_user_id', from)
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
  ]);
  // A failed read must not turn into "everyone is on": better a missing push than ignoring a mute.
  if (prefs.error || quiet.error) return json({ error: 'preferences_lookup_failed' }, 500);

  const decision = decidePush({
    prefs: (prefs.data ?? []) as PrefRow[],
    quiet: quiet.data as QuietHours | null,
    category: 'message',
    spaceId: cycle.space_id,
    now: new Date(),
  });
  if (decision !== 'send') return json({ skipped: decision });

  const channel = channelFor('message');
  const pushes: ExpoPush[] = (tokens.data ?? []).map((row) => {
    const lang = pushLang(row.language);
    const { title, body } = buildSitPush({
      lang,
      event: call.event,
      day: cycle.planned_day as string,
      nickname: nickname.data?.nickname,
      profileName: sender.data?.name,
    });
    return buildExpoPush({
      to: row.token as string,
      channelId: soundChannelId(channel.androidId, row),
      lang,
      title,
      body,
      data: { spaceId: cycle.space_id, room: '1', sitdown: '1' },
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
