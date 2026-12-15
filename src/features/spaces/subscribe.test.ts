import { subscribeToSpaceChanges } from './api';

// Mimics supabase-js: channel(topic) returns the SAME object for a topic that is still mockOpen,
// and .on() after .subscribe() throws. Two live subscriptions must not share a topic.
const mockOpen = new Map<string, { subscribed: boolean }>();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    channel: (topic: string) => {
      const channel = mockOpen.get(topic) ?? { subscribed: false };
      mockOpen.set(topic, channel);
      const api = {
        on: () => {
          if (channel.subscribed) {
            throw new Error(`cannot add \`postgres_changes\` callbacks for realtime:${topic}`);
          }
          return api;
        },
        subscribe: () => {
          channel.subscribed = true;
          return api;
        },
        topic,
      };
      return api;
    },
    removeChannel: () => undefined,
  },
}));

test('two simultaneous space-list subscriptions do not collide', () => {
  mockOpen.clear();
  expect(() => {
    subscribeToSpaceChanges(() => undefined);
    subscribeToSpaceChanges(() => undefined);
  }).not.toThrow();
});
