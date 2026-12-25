import { supabase } from '@/lib/supabase';

import type { ServerKey } from './logic';

type Row = { key_id: string; public_key: string; replaced_at: string | null };

const fromRow = (row: Row): ServerKey => ({
  keyId: row.key_id,
  publicKey: row.public_key,
  replaced: row.replaced_at !== null,
});

/**
 * Every key one person ever published, newest first. RLS gives my own and my Room partner's.
 * Throws when the server cannot be asked: "no answer" must never read as "no key".
 */
export async function loadKeys(userId: string): Promise<ServerKey[]> {
  const { data, error } = await supabase
    .from('device_keys')
    .select('key_id, public_key, replaced_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map(fromRow);
}

export async function publishKey(keyId: string, publicKey: string): Promise<ServerKey> {
  const { data, error } = await supabase.rpc('publish_device_key', {
    p_key_id: keyId,
    p_public: publicKey,
  });
  if (error) throw new Error(error.message);
  return fromRow(data);
}
