import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import type { ThemeColors } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { loadChatTheme, saveChatTheme } from './api';
import { chatPalette } from './palette';

function useThemeQuery(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const key = queryKeys.chatTheme(userId, spaceId);
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadChatTheme(spaceId),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
  return { key, color: query.data ?? null };
}

/** The colours our chat theme lays over the app's, or null when we chose none. */
export function useChatTint(spaceId: string): Partial<ThemeColors> | null {
  const { color } = useThemeQuery(spaceId);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return useMemo(() => (color ? chatPalette(color, scheme) : null), [color, scheme]);
}

/** The chosen colour and how to change it: shown at once, put back if the server refuses. */
export function useChatThemeChoice(spaceId: string) {
  const client = useQueryClient();
  const { key, color } = useThemeQuery(spaceId);
  const [failed, setFailed] = useState(false);

  const choose = useCallback(
    async (next: string | null) => {
      setFailed(false);
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, next);
      if (await saveChatTheme(spaceId, next)) return;
      setFailed(true);
      void client.invalidateQueries({ queryKey: key });
    },
    [client, key, spaceId],
  );

  return { color, choose, failed };
}
