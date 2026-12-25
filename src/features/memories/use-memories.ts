import type { MemoriesData } from './types';

/** Placeholder until the data side lands: an empty tree. */
export function useMemories(_spaceId: string): MemoriesData {
  return {
    memories: [],
    loading: false,
    error: null,
    add: async () => false,
    update: async () => false,
    remove: async () => false,
    reload: () => {},
  };
}
