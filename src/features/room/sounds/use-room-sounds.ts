import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { roomStore } from '../local';
import { soundRecord } from '../local/media';
import { soundFile, soundKey } from '../local/row';
import { fileMeta, keepSealedFile } from '../sealed/files';
import { loadRoomSounds, removeRoomSound, soundLink, type RoomSound } from './api';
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
    const gone = query.data?.find((s) => s.id === id);
    if (gone) {
      await roomStore.removeFile({ userId, spaceId }, soundFile(spaceId, id, gone.format));
    }
    await roomStore.removeValue({ userId, spaceId }, soundKey(id));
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
export function useRoomSound(spaceId: string, id: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.roomSound(userId, id),
    queryFn: async () => unwrap(await soundRecord({ userId, spaceId }, id)),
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
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.photo(`room-sounds/${soundPath(sound.space_id, sound.id, sound.format)}`),
    queryFn: async () => {
      const scope = { userId, spaceId: sound.space_id };
      const name = soundFile(sound.space_id, sound.id, sound.format);
      const epoch = roomStore.epoch();
      const kept = await roomStore.fileUri(scope, name);
      if (kept) return kept;
      const link = unwrap(await soundLink(sound));
      const file = await fileMeta(scope, sound.id);
      if (file) return keepSealedFile(scope, name, link, file);
      void roomStore.saveFile(scope, name, link, epoch);
      return link;
    },
    enabled: wanted,
    ...cacheOptions('photo'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}
