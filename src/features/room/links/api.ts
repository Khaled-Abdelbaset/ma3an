import { supabase } from '@/lib/supabase';
import type { Json } from '@/types/database';

import { openOne } from '../sealed/messages';
import { sealing } from '../sealed/sealing';
import type { Message } from '../types';
import type { LinkPreview } from './preview';

/**
 * Attaches a preview to my message. A sealed one is sealed again with the card inside, so the
 * server never sees which page it was. Null when the server did not take it.
 */
export async function saveLinkPreview(
  message: Message,
  preview: LinkPreview,
): Promise<Message | null> {
  try {
    if (message.sender_key) return await addSealedPreview(message, preview);
    const { data, error } = await supabase.rpc('set_link_preview', {
      p_message: message.id,
      p_preview: preview as unknown as Json,
    });
    return error ? null : data;
  } catch {
    return null;
  }
}

async function addSealedPreview(message: Message, preview: LinkPreview) {
  const how = await sealing(message.space_id);
  if (how.mode !== 'sealed' || !message.body) return null;
  const { sealer } = how;
  const rev = (message.rev ?? 1) + 1;
  const { data, error } = await supabase.rpc('add_sealed_preview', {
    p_message: message.id,
    p_sealed: sealer.seal(
      { table: 'messages', spaceId: message.space_id, itemId: message.client_id },
      rev,
      { text: message.body, preview },
    ),
    p_sender_key: sealer.senderKey,
    p_recipient_key: sealer.recipientKey,
    p_rev: rev,
  });
  return error ? null : openOne(data);
}
