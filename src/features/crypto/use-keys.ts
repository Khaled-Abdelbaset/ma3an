import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { loadKeys } from './api';
import { fromBase64 } from './bytes';
import { checkDeviceKey, startFresh } from './keys';
import { partnerKeyChanged } from './logic';
import { safetyCode } from './safety';

/** This phone's key state; checked at start and again whenever the app comes back. */
export function useDeviceKey() {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.deviceKey(userId),
    queryFn: () => checkDeviceKey(userId),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
}

export function useStartFresh() {
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => startFresh(userId),
    onSuccess: (state) => {
      // A failure leaves the question open, so it can be asked again.
      if (state.state === 'ready') client.setQueryData(queryKeys.deviceKey(userId), state);
    },
  });
}

/** My partner's current public key; null when their app has published none. */
export function usePartnerKey(partnerId: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.partnerKey(userId, partnerId),
    queryFn: async () => (await loadKeys(partnerId)).find((key) => !key.replaced) ?? null,
    enabled: !!userId && !!partnerId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
}

export function useSafetyCode(mine: string | undefined, theirs: string | undefined) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.safetyCode(userId, mine ?? '', theirs ?? ''),
    queryFn: () => safetyCode(fromBase64(mine as string), fromBase64(theirs as string)),
    enabled: !!mine && !!theirs,
    staleTime: Infinity,
    meta: PRIVATE_META,
  });
}

const seenKey = (userId: string, partnerId: string) => `ma3an.partnerKey.${userId}.${partnerId}`;

/** True from when my partner's key changes until I close the notice. */
export function usePartnerKeyNotice(partnerId: string) {
  const userId = useSession().session?.user.id ?? '';
  const current = usePartnerKey(partnerId).data?.keyId ?? null;
  const [seen, setSeen] = useState<{ of: string; keyId: string | null } | null>(null);
  const storage = seenKey(userId, partnerId);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storage)
      .then((keyId) => {
        if (active) setSeen({ of: storage, keyId });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [storage]);

  const known = seen?.of === storage ? seen : null;
  const first = !!known && known.keyId === null && current !== null;

  // Their first key is remembered without a word.
  useEffect(() => {
    if (first) AsyncStorage.setItem(storage, current as string).catch(() => undefined);
  }, [first, current, storage]);

  return {
    changed: !!known && partnerKeyChanged(known.keyId, current),
    dismiss() {
      if (current === null) return;
      setSeen({ of: storage, keyId: current });
      AsyncStorage.setItem(storage, current).catch(() => undefined);
    },
  };
}
