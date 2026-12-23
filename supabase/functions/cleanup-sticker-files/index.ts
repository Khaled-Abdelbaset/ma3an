// Edge Function cleanup-sticker-files (MA3-249).
//
// Called by the nightly job private.cleanup_sticker_files. Deployed with verify_jwt = false, like
// the other functions the database calls. The request body is ignored: WHICH files to remove is
// decided by the database (public.stale_sticker_files, service role only), so a stranger calling
// this can only run the cleanup early.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'space-stickers';
const BATCH = 100;
const MAX_BATCHES = 10;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  let removed = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const { data, error } = await admin.rpc('stale_sticker_files', { p_limit: BATCH });
    if (error) return json({ error: 'lookup_failed', removed }, 500);
    const names = ((data ?? []) as { name: string }[]).map((row) => row.name);
    if (names.length === 0) break;
    const result = await admin.storage.from(BUCKET).remove(names);
    if (result.error) return json({ error: 'remove_failed', removed }, 502);
    // Nothing removed means the same names would come back: stop instead of looping.
    if ((result.data?.length ?? 0) === 0) break;
    removed += result.data.length;
  }
  return json({ removed });
});
