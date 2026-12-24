// Edge Function notify-reaction (MA3-10, CP1).
//
// Called by the database trigger `on_reaction_created_notify` with `{ reaction_id }`. It sends an
// Expo push to the other partner. Deployed with verify_jwt = false, like the other push
// functions, because the database calls it without a token. That is safe because the body is
// never trusted: the reaction is read from the database, must be under two minutes old, and is
// pushed only once (reactions.pushed_at).
//
// A reaction is part of the chat, so it follows the "message" category: the same mute, channel,
// quiet hours and preview consent.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { channelFor } from '../_shared/channels.ts';
import { decidePush, type PrefRow, type QuietHours } from '../_shared/prefs.ts';
import { buildExpoPush, pushLang, shouldHideContent, type ExpoPush } from '../_shared/push.ts';
import { buildReactionPush, isFresh, parseReactionId, type TargetType } from './message.ts';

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
  const reactionId = parseReactionId(payload);
  if (!reactionId) return json({ error: 'invalid_reaction_id' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: reaction, error: reactionError } = await admin
    .from('reactions')
    .select('id, space_id, user_id, target_type, emoji, created_at')
    .eq('id', reactionId)
    .maybeSingle();
  if (reactionError) return json({ error: 'reaction_lookup_failed' }, 500);
  // Removed again before this call: nothing to say.
  if (!reaction?.emoji) return json({ skipped: 'reaction_not_found' });
  if (!isFresh(reaction.created_at, Date.now())) return json({ skipped: 'not_fresh' });

  // First writer wins: a repeated call for the same reaction stops here.
  const { data: claimed, error: claimError } = await admin
    .from('reactions')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', reaction.id)
    .is('pushed_at', null)
    .select('id');
  if (claimError) return json({ error: 'claim_failed' }, 500);
  if (!claimed?.length) return json({ skipped: 'already_sent' });

  const { data: members } = await admin
    .from('space_members')
    .select('user_id')
    .eq('space_id', reaction.space_id)
    .neq('user_id', reaction.user_id);
  const receiver = members?.[0]?.user_id as string | undefined;
  if (!receiver) return json({ sent: 0 });

  const [tokens, sender, nickname, prefs, quiet, consent] = await Promise.all([
    admin.from('push_tokens').select('token, language').eq('user_id', receiver),
    admin.from('profiles').select('name').eq('id', reaction.user_id).maybeSingle(),
    admin
      .from('nicknames')
      .select('nickname')
      .eq('space_id', reaction.space_id)
      .eq('owner_id', receiver)
      .eq('target_user_id', reaction.user_id)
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
    spaceId: reaction.space_id,
    now: new Date(),
  });
  if (decision !== 'send') return json({ skipped: decision });

  const channel = channelFor('message');
  // A failed consent read hides the text: the private choice is the default.
  const hideContent = shouldHideContent(channel.sensitive, consent.data?.push_previews);
  const pushes: ExpoPush[] = (tokens.data ?? []).map((row) => {
    const lang = pushLang(row.language);
    const { title, body } = buildReactionPush({
      lang,
      target: reaction.target_type as TargetType,
      emoji: reaction.emoji as string,
      nickname: nickname.data?.nickname,
      profileName: sender.data?.name,
    });
    return buildExpoPush({
      to: row.token as string,
      channelId: channel.androidId,
      lang,
      title,
      body,
      data: { spaceId: reaction.space_id, room: '1' },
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
