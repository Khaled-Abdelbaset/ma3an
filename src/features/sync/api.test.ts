import { subscribeToAppChanges } from './api';

// Mimics supabase-js: channel(topic) returns the SAME object for a topic that is still open,
// and .on() after .subscribe() throws. Two live subscriptions must not share a topic.
const mockOpen = new Map<string, { subscribed: boolean }>();
const mockTopics: string[] = [];
let mockStatus: ((status: string) => void) | null = null;

jest.mock('@/lib/supabase', () => ({
  supabase: {
    channel: (topic: string) => {
      mockTopics.push(topic);
      const channel = mockOpen.get(topic) ?? { subscribed: false };
      mockOpen.set(topic, channel);
      const api = {
        on: () => {
          if (channel.subscribed) {
            throw new Error(`cannot add \`postgres_changes\` callbacks for realtime:${topic}`);
          }
          return api;
        },
        subscribe: (callback?: (status: string) => void) => {
          channel.subscribed = true;
          mockStatus = callback ?? null;
          return api;
        },
        topic,
      };
      return api;
    },
    removeChannel: () => undefined,
  },
}));

beforeEach(() => {
  mockOpen.clear();
  mockTopics.length = 0;
  mockStatus = null;
});

test('two simultaneous subscriptions do not collide', () => {
  expect(() => {
    subscribeToAppChanges(
      () => undefined,
      () => undefined,
    );
    subscribeToAppChanges(
      () => undefined,
      () => undefined,
    );
  }).not.toThrow();
  expect(new Set(mockTopics).size).toBe(2);
});

test('reports a rejoin only after the first connection', () => {
  const onRejoined = jest.fn();
  subscribeToAppChanges(() => undefined, onRejoined);
  mockStatus?.('SUBSCRIBED');
  expect(onRejoined).not.toHaveBeenCalled();
  mockStatus?.('CHANNEL_ERROR');
  mockStatus?.('SUBSCRIBED');
  expect(onRejoined).toHaveBeenCalledTimes(1);
});
