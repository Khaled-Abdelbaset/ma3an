import { planChannelSetup } from './android';
import { liveChannels, SOUND_TAG, soundChannelId } from './channels';
import {
  DEFAULT_SOUNDS,
  parseSounds,
  pickerCurrent,
  soundTags,
  type SoundSettings,
} from './sounds';

const bell = {
  kind: 'sound',
  uri: 'content://media/internal/audio/media/1',
  title: 'Bell',
} as const;
const drop = {
  kind: 'sound',
  uri: 'content://media/internal/audio/media/2',
  title: 'Drop',
} as const;

describe('sound tags', () => {
  it('leaves the default sound without a tag, so nothing changes for it', () => {
    expect(soundTags(DEFAULT_SOUNDS)).toEqual({ app_sound: '', room_sound: '' });
  });

  it('gives the Room the app sound until it has its own', () => {
    const follow = soundTags({ app: bell, room: null });
    expect(follow.room_sound).toBe(follow.app_sound);
    const own = soundTags({ app: bell, room: drop });
    expect(own.room_sound).not.toBe(own.app_sound);
    expect(soundTags({ app: bell, room: { kind: 'default' } }).room_sound).toBe('');
  });

  it('writes tags the database accepts', () => {
    for (const tag of Object.values(soundTags({ app: bell, room: { kind: 'silent' } }))) {
      expect(tag).toMatch(SOUND_TAG);
    }
  });

  it('tells the picker what is chosen', () => {
    expect(pickerCurrent({ kind: 'default' })).toBeNull();
    expect(pickerCurrent({ kind: 'silent' })).toBe('');
    expect(pickerCurrent(bell)).toBe(bell.uri);
  });

  it('reads back what was saved and survives bad data', () => {
    const saved: SoundSettings = { app: bell, room: { kind: 'silent' } };
    expect(parseSounds(JSON.stringify(saved))).toEqual(saved);
    for (const bad of [null, 'x', '{"app":{"kind":"sound"}}']) {
      expect(parseSounds(bad)).toEqual(DEFAULT_SOUNDS);
    }
  });
});

describe('sound channels', () => {
  const tags = { app_sound: 'saaaaaaaa', room_sound: 'silent' };

  it('picks the channel by the scope of its kind', () => {
    expect(soundChannelId('habit_added_v1', tags)).toBe('habit_added_v1__saaaaaaaa');
    expect(soundChannelId('ping_reminder_v1', tags)).toBe('ping_reminder_v1__saaaaaaaa');
    for (const id of ['message_v1', 'ping_thinking_v2', 'mood_v1', 'date_reminders_v1']) {
      expect(soundChannelId(id, tags)).toBe(`${id}__silent`);
    }
  });

  it('keeps the plain channel for a row without sounds or with a bad tag', () => {
    expect(soundChannelId('message_v1', {})).toBe('message_v1');
    expect(soundChannelId('message_v1', null)).toBe('message_v1');
    expect(soundChannelId('message_v1', { room_sound: '' })).toBe('message_v1');
    expect(soundChannelId('message_v1', { room_sound: 'x y' })).toBe('message_v1');
  });

  it('replaces the old channels and copies their settings', () => {
    const existing = liveChannels().map((c) => c.androidId);
    const { create, remove } = planChannelSetup(existing, tags);
    expect(create.find((c) => c.androidId === 'message_v1')).toMatchObject({
      id: 'message_v1__silent',
      copyFrom: 'message_v1',
    });
    expect(remove).toEqual(existing);
  });

  it('goes back to the plain channels and leaves foreign ones alone', () => {
    const { remove } = planChannelSetup(
      ['message_v1__silent', 'expo_notifications_fallback_notification_channel'],
      { app_sound: '', room_sound: '' },
    );
    expect(remove).toEqual(['message_v1__silent']);
  });

  it('changes nothing for a sound that is already set up', () => {
    const ids = planChannelSetup([], tags).create.map((c) => c.id);
    const again = planChannelSetup(ids, tags);
    expect(again.remove).toEqual([]);
    expect(again.create.every((c) => c.copyFrom === null)).toBe(true);
  });
});
