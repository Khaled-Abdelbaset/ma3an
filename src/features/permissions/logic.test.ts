import { DEFAULT_CONSENTS } from '@/features/privacy/consents';

import { SETUP_ITEMS, itemsToAsk, offItems, parseAsked, withAsked } from './logic';

const allOn = {
  ...DEFAULT_CONSENTS,
  read_receipts: true,
  mood_sharing: true,
};

describe('offItems', () => {
  it('lists every item on a fresh install, notifications first', () => {
    expect(offItems('undetermined', DEFAULT_CONSENTS)).toEqual([...SETUP_ITEMS]);
    expect(SETUP_ITEMS[0]).toBe('notifications');
  });

  it('lists a blocked notification permission as off', () => {
    expect(offItems('denied', allOn)).toEqual(['notifications']);
  });

  it('leaves out notifications when this build cannot ask for them', () => {
    expect(offItems('unavailable', allOn)).toEqual([]);
  });

  it('is empty when everything is on', () => {
    expect(offItems('granted', allOn)).toEqual([]);
  });

  it('never asks for a consent with no working feature behind it', () => {
    expect(SETUP_ITEMS).not.toContain('presence_visible');
    expect(SETUP_ITEMS).not.toContain('photo_sharing');
  });

  it('does not offer text in notifications: a message push never carries it', () => {
    expect(SETUP_ITEMS).not.toContain('push_previews');
  });
});

describe('itemsToAsk', () => {
  it('skips what was already asked, so each item is asked once', () => {
    expect(itemsToAsk(['notifications', 'mood_sharing'], ['notifications'])).toEqual([
      'mood_sharing',
    ]);
  });

  it('asks an item a later update adds, even after the others were answered', () => {
    const older = SETUP_ITEMS.slice(0, -1);
    expect(itemsToAsk([...SETUP_ITEMS], older)).toEqual([SETUP_ITEMS[SETUP_ITEMS.length - 1]]);
  });
});

describe('the stored list of asked items', () => {
  it('reads nothing or broken text as nothing asked', () => {
    expect(parseAsked(null)).toEqual([]);
    expect(parseAsked('not json')).toEqual([]);
    expect(parseAsked('{"a":1}')).toEqual([]);
  });

  it('keeps only text entries', () => {
    expect(parseAsked('["notifications",3]')).toEqual(['notifications']);
  });

  it('adds an item once', () => {
    expect(withAsked(['notifications'], 'notifications')).toEqual(['notifications']);
    expect(withAsked([], 'mood_sharing')).toEqual(['mood_sharing']);
  });
});
