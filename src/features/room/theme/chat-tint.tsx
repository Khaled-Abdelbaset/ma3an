import type { ReactNode } from 'react';

import { ThemeTintContext } from '@/hooks/theme-context';

import { useChatTint } from './use-chat-theme';

/**
 * Lays our chat theme over one of the chat's side screens. With none chosen the context stays
 * empty, so the screen looks as before. The chat itself goes through RoomMood, which fades.
 */
export function ChatTint({ spaceId, children }: { spaceId: string; children: ReactNode }) {
  const tint = useChatTint(spaceId);
  return <ThemeTintContext.Provider value={tint}>{children}</ThemeTintContext.Provider>;
}
