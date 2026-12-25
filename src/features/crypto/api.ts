import { supabase } from '@/lib/supabase';

import type { ServerKey } from './logic';

type Row = {
  key_id: string;
  public_key: string;
  replaced_at: string | null;
  delivered_before?: string | null;
};

const COLUMNS = 'key_id, public_key, replaced_at, delivered_before';

const fromRow = (row: Row): ServerKey => ({
  keyId: row.key_id,
  publicKey: row.public_key,
  replaced: row.replaced_at !== null,
  deliveredBefore: row.delivered_before ?? null,
});

/**
 * Every key one person ever published, newest first. RLS gives my own and my Room partner's.
 * Throws when the server cannot be asked: "no answer" must never read as "no key".
 */
export async function loadKeys(userId: string): Promise<ServerKey[]> {
  const { data, error } = await supabase
    .from('device_keys')
    .select(COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map(fromRow);
}

/** The keys with these ids: mine or my Room partner's. */
export async function loadKeysById(ids: string[]): Promise<ServerKey[]> {
  const { data, error } = await supabase.from('device_keys').select(COLUMNS).in('key_id', ids);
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
