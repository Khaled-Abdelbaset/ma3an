import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import type { PingKind } from '@/features/notifications/channels';
import { newClientId } from '@/features/room/logic';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadPingUsage, sendPing } from './api';
import { pingAttemptKey, pingErrorKey } from './logic';

/** Sending pings from one space: the state of the last send and, when asked for, the count. */
export function usePings(spaceId: string, showCount: boolean) {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const client = useQueryClient();
  const { t } = useTranslation();
  const [sending, setSending] = useState<PingKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // The client id of a send that has not arrived, so tapping again after a lost answer is safe.
  const attempts = useRef(new Map<string, string>());

  const usage = useQuery({
    queryKey: queryKeys.pingUsage(userId),
    queryFn: async () => unwrap(await loadPingUsage()),
    enabled: showCount && !!userId,
    ...cacheOptions('room'),
    refetchOnMount: 'always',
    meta: PRIVATE_META,
    placeholderData: undefined,
  });

  async function send(kind: PingKind, target?: string) {
    if (sending) return;
    const key = pingAttemptKey(spaceId, kind, target);
    const clientId = attempts.current.get(key) ?? newClientId();
    attempts.current.set(key, clientId);
    setSending(kind);
    setError(null);
    setSent(false);
    const failed = await sendPing({ spaceId, clientId, kind, target });
    setSending(null);
    if (failed === null) {
      attempts.current.delete(key);
      setSent(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // A partner ping is also a Room message; Realtime usually brings it first.
      void client.invalidateQueries({ queryKey: queryKeys.roomMessages(userId, spaceId) });
    } else {
      setError(t(pingErrorKey(failed)));
    }
    void client.invalidateQueries({ queryKey: queryKeys.pingUsage(userId) });
  }

  function reset() {
    setError(null);
    setSent(false);
  }

  return { send, sending, sent, error, usage: usage.data, reset };
}
