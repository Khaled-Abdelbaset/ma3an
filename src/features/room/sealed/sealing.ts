/** Whether, and how, what I am about to send is encrypted. Asked at the moment of sending. */
import { loadKeys } from '@/features/crypto/api';
import { sealPayload, type ItemContext, type Payload } from '@/features/crypto/envelope';
import { sealingKeys } from '@/features/crypto/keys';
import { cryptoSupported } from '@/features/crypto/primitives';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

export type Sealer = {
  userId: string;
  senderKey: string;
  recipientKey: string;
  /** `rev` is the version the value becomes: 1 for a new item. */
  seal: (
    context: Omit<ItemContext, 'senderId'>,
    rev: number,
    payload: Omit<Payload, 'v'>,
  ) => string;
};

export type Sealing =
  /** A build without the crypto modules: as before. */
  | { mode: 'plain' }
  | { mode: 'sealed'; sealer: Sealer }
  /**
   * Nothing may be sent now. `transient`: it can go later by itself. `reason`: it waits for
   * something other than the network.
   */
  | { mode: 'refused'; error: string; transient: boolean; reason?: boolean };

export async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('not_authenticated');
  return id;
}

/** The other person of the Room, or null while I am alone. Throws when the server cannot say. */
export async function partnerOf(spaceId: string, userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('space_members')
    .select('user_id')
    .eq('space_id', spaceId)
    .neq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.user_id ?? null;
}

const refused = (error: string, transient: boolean, reason = false): Sealing => ({
  mode: 'refused',
  error,
  transient,
  reason,
});

export async function sealing(spaceId: string): Promise<Sealing> {
  if (!cryptoSupported()) return { mode: 'plain' };
  try {
    const userId = await currentUserId();
    const partnerId = await partnerOf(spaceId, userId);
    if (!partnerId) return refused(t('room.err.noPartner'), false);
    const keys = await sealingKeys(userId, partnerId);
    if (!keys.ok) {
      switch (keys.reason) {
        case 'replaced':
          return refused(t('keys.replaced'), false);
        case 'noPartnerKey':
          return refused(t('keys.waitingPartner'), true, true);
        case 'needsChoice':
          return refused(t('keys.choiceNeeded'), true, true);
        case 'unsupported':
          return { mode: 'plain' };
        case 'unavailable':
          return refused(t('error.network'), true);
      }
    }
    const { senderKey, recipientKey } = keys;
    return {
      mode: 'sealed',
      sealer: {
        userId,
        senderKey,
        recipientKey,
        seal: (context, rev, payload) =>
          sealPayload(keys, { ...context, senderId: userId }, rev, payload),
      },
    };
  } catch {
    return refused(t('error.network'), true);
  }
}

/** My partner changed phones between asking for the key and sending: once more, with the new one. */
export async function retryStale<T extends { error: { message?: string } | null }>(
  send: () => PromiseLike<T>,
): Promise<T> {
  const first = await send();
  return first.error?.message?.includes('stale_key') ? send() : first;
}

export { loadKeys };
