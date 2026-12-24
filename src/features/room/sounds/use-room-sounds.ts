import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadRoomSound, loadRoomSounds, removeRoomSound, soundLink, type RoomSound } from './api';
import { soundPath } from './logic';

const NONE: RoomSound[] = [];

/** Our own sounds. Asked again whenever the picker opens: my partner may have made one. */
export function useRoomSounds(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.roomSounds(userId, spaceId),
    queryFn: async () => unwrap(await loadRoomSounds(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });

  async function remove(id: string): Promise<string | null> {
    const error = await removeRoomSound(id);
    if (error !== null) return error;
    // Messages that carry it say so at once.
    client.setQueryData(queryKeys.roomSound(userId, id), null);
    void client.invalidateQueries({ queryKey: queryKeys.roomStorage(userId, spaceId) });
    await client.invalidateQueries({ queryKey: queryKeys.roomSounds(userId, spaceId) });
    return null;
  }

  return {
    userId,
    sounds: query.data ?? NONE,
    loading: query.isPending,
    loaded: query.data !== undefined,
    error: errorText(query.error),
    reload: () => void query.refetch(),
    remove,
  };
}

/** The sound of a message: undefined until known, null once its maker deleted it. */
export function useRoomSound(id: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.roomSound(userId, id),
    queryFn: async () => unwrap(await loadRoomSound(id)),
    enabled: !!userId,
    ...cacheOptions('room'),
    // A sound never changes; only deleting removes it.
    staleTime: 5 * 60 * 1000,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}

/** A signed link to the file, asked for only once `wanted`: a list signs nothing by itself. */
export function useSoundLink(sound: RoomSound, wanted: boolean) {
  return useQuery({
    queryKey: queryKeys.photo(`room-sounds/${soundPath(sound.space_id, sound.id, sound.format)}`),
    queryFn: async () => unwrap(await soundLink(sound)),
    enabled: wanted,
    ...cacheOptions('photo'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}
