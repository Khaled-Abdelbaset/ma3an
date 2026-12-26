// Edge Function notify-new-habit (MA3-34, F20).
//
// Called by the database trigger `on_habit_created_notify` with `{ habit_id }`. It sends an Expo
// push to every OTHER member of the habit's space. It needs no secret of its own: the service-role
// key it uses is injected by Supabase (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
//
// Deployed with verify_jwt = false because the database calls it without a token. That is safe
// because the body is never trusted: the habit is read from the database, must have been created
// in the last two minutes, and a habit is pushed only once (public.habit_push_log).
//
// Preferences (MA3-168): a receiver who switched the "habit added" category off, for all spaces
// or for this one, or who is inside their quiet hours, gets no push. The habit itself is still
// saved and shown; only the push is skipped. Channel ids and the decision rules live in
// ../_shared, the same files the app uses.
//
// Privacy: the text holds only what every member already sees (space title, habit title, goal)
// and the adder's name as THE RECEIVER sees it: their own nickname for the adder IN THIS SPACE if
// they set one (a nickname belongs to one space, MA3-24), else the adder's own profile name. It is built per receiver, never shared.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { channelFor, soundChannelId } from '../_shared/channels.ts';
import { decidePush, type PrefRow, type QuietHours } from '../_shared/prefs.ts';
import { buildExpoPush, pushLang, type ExpoPush } from '../_shared/push.ts';
import {
  buildMessage,
  chunk,
  displayName,
  isFresh,
  nicknamesForAdder,
  type NicknameRow,
  parseHabitId,
} from './message.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100;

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
  const habitId = parseHabitId(payload);
  if (!habitId) return json({ error: 'invalid_habit_id' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: habit, error: habitError } = await admin
    .from('habits')
    .select('id, title, kind, target, space_id, created_by, created_at')
    .eq('id', habitId)
    .maybeSingle();
  if (habitError) return json({ error: 'habit_lookup_failed' }, 500);
  if (!habit) return json({ skipped: 'habit_not_found' });
  if (!isFresh(habit.created_at, Date.now())) return json({ skipped: 'not_fresh' });

  // First writer wins: a repeated call for the same habit stops here.
  const { error: logError } = await admin.from('habit_push_log').insert({ habit_id: habit.id });
  if (logError) return json({ skipped: logError.code === '23505' ? 'already_sent' : 'log_failed' });

  const { data: members } = await admin
    .from('space_members')
    .select('user_id')
    .eq('space_id', habit.space_id)
    .neq('user_id', habit.created_by);
  const receivers = (members ?? []).map((m) => m.user_id as string);
  if (receivers.length === 0) return json({ sent: 0 });

  const [tokens, space, adder, nicknames, prefs, quiet] = await Promise.all([
    admin.from('push_tokens').select('*').in('user_id', receivers),
    admin.from('spaces').select('title').eq('id', habit.space_id).maybeSingle(),
    admin.from('profiles').select('name').eq('id', habit.created_by).maybeSingle(),
    admin
      .from('nicknames')
      .select('owner_id, target_user_id, space_id, nickname')
      .eq('target_user_id', habit.created_by)
      .eq('space_id', habit.space_id)
      .in('owner_id', receivers),
    admin
      .from('notification_preferences')
      .select('user_id, category, space_id, enabled')
      .eq('category', 'habit_added')
      .in('user_id', receivers),
    admin
      .from('notification_quiet_hours')
      .select('user_id, enabled, start_minute, end_minute, timezone')
      .in('user_id', receivers),
  ]);
  // A failed read must not turn into "everyone is on": better a missing push than ignoring a mute.
  if (prefs.error || quiet.error) return json({ error: 'preferences_lookup_failed' }, 500);

  const prefsBy = new Map<string, PrefRow[]>();
  for (const row of prefs.data ?? []) {
    const list = prefsBy.get(row.user_id as string) ?? [];
    list.push(row as PrefRow);
    prefsBy.set(row.user_id as string, list);
  }
  const quietBy = new Map<string, QuietHours>(
    (quiet.data ?? []).map((row) => [row.user_id as string, row as QuietHours]),
  );
  const now = new Date();
  const channelId = channelFor('habit_added').androidId;
  let skipped = 0;
  // A failed nickname read only means the adder's own name is used; the push is not blocked.
  const nicknameBy = nicknamesForAdder(
    (nicknames.data ?? []) as NicknameRow[],
    habit.created_by,
    habit.space_id,
  );

  const messages: ExpoPush[] = [];
  for (const row of tokens.data ?? []) {
    const userId = row.user_id as string;
    const decision = decidePush({
      prefs: prefsBy.get(userId) ?? [],
      quiet: quietBy.get(userId),
      category: 'habit_added',
      spaceId: habit.space_id,
      now,
    });
    if (decision !== 'send') {
      skipped++;
      continue;
    }
    const lang = pushLang(row.language);
    const { title, body } = buildMessage({
      lang,
      adderName: displayName(nicknameBy.get(row.user_id as string), adder.data?.name, lang),
      habitTitle: habit.title,
      kind: habit.kind,
      target: habit.target,
      spaceTitle: space.data?.title ?? '',
    });
    messages.push(
      buildExpoPush({
        to: row.token as string,
        channelId: soundChannelId(channelId, row),
        lang,
        title,
        body,
        data: { spaceId: habit.space_id, habitId: habit.id },
      }),
    );
  }

  let sent = 0;
  const dead: string[] = [];
  for (const group of chunk(messages, BATCH)) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(group),
    });
    if (!response.ok) {
      // Includes the 401/403 Expo answers when "enhanced push security" is turned on.
      console.error('expo push failed', response.status, await response.text());
      continue;
    }
    const result = (await response.json()) as {
      data?: { status: string; details?: { error?: string } }[];
    };
    (result.data ?? []).forEach((ticket, i) => {
      if (ticket.status === 'ok') sent++;
      else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(group[i].to);
      else console.error('expo ticket error', JSON.stringify(ticket));
    });
  }

  // The phone no longer has the app: forget its token so it is not tried again.
  if (dead.length > 0) await admin.from('push_tokens').delete().in('token', dead);

  return json({ sent, skipped, removed: dead.length });
});
