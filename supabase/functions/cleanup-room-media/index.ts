// Edge Function cleanup-room-media (MA3-11).
//
// Called by the nightly job private.cleanup_media_files. Deployed with verify_jwt = false, like
// the other functions the database calls. The request body is ignored: WHICH files to remove is
// decided by the database (public.stale_media_files, stale_sound_files, stale_memory_files,
// stale_sit_files and stale_yearend_files, service role only), so a stranger calling this can only run the cleanup early.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

// Photos and voice notes first: a failure with the couple's own sounds must not hold them up.
const SOURCES = [
  { bucket: 'room-media', lookup: 'stale_media_files' },
  { bucket: 'room-sounds', lookup: 'stale_sound_files' },
  { bucket: 'room-memories', lookup: 'stale_memory_files' },
  { bucket: 'room-sitdown', lookup: 'stale_sit_files' },
  { bucket: 'room-yearend', lookup: 'stale_yearend_files' },
];
const BATCH = 100;
const MAX_BATCHES = 10;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function clean(
  admin: SupabaseClient,
  { bucket, lookup }: (typeof SOURCES)[number],
): Promise<{ removed: number; error?: string }> {
  let removed = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const { data, error } = await admin.rpc(lookup, { p_limit: BATCH });
    if (error) return { removed, error: 'lookup_failed' };
    const names = ((data ?? []) as { name: string }[]).map((row) => row.name);
    if (names.length === 0) break;
    const result = await admin.storage.from(bucket).remove(names);
    if (result.error) return { removed, error: 'remove_failed' };
    // Nothing removed means the same names would come back: stop instead of looping.
    if ((result.data?.length ?? 0) === 0) break;
    removed += result.data.length;
  }
  return { removed };
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  let removed = 0;
  let error: string | undefined;
  for (const source of SOURCES) {
    const result = await clean(admin, source);
    removed += result.removed;
    error ??= result.error;
  }
  return error ? json({ error, removed }, 502) : json({ removed });
});
