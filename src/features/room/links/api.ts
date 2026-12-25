import { supabase } from '@/lib/supabase';
import type { Json } from '@/types/database';

import type { Message } from '../types';
import type { LinkPreview } from './preview';

/** Attaches a preview to my message. Null when the server did not take it. */
export async function saveLinkPreview(
  messageId: string,
  preview: LinkPreview,
): Promise<Message | null> {
  try {
    const { data, error } = await supabase.rpc('set_link_preview', {
      p_message: messageId,
      p_preview: preview as unknown as Json,
    });
    return error ? null : data;
  } catch {
    return null;
  }
}
