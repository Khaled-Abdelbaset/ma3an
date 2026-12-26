import {
  buildMessageData,
  buildMessagePush,
  isFresh,
  parseMessageId,
  parseScheduledId,
  parseSecretId,
} from './message';

const ID = 'a0000000-0000-4000-8000-000000000001';

describe('notify-new-message helpers', () => {
  it('accepts only a well formed message id', () => {
    expect(parseMessageId({ message_id: ID.toUpperCase() })).toBe(ID);
    expect(parseMessageId({ message_id: 'x' })).toBeNull();
    expect(parseMessageId(null)).toBeNull();
  });

  it('tells an arrived scheduled message from a chat message', () => {
    expect(parseScheduledId({ scheduled_id: ID })).toBe(ID);
    expect(parseScheduledId({ message_id: ID })).toBeNull();
    expect(parseMessageId({ scheduled_id: ID })).toBeNull();
  });

  it('pushes only a message sent moments ago', () => {
    const now = Date.parse('2026-12-23T10:00:00Z');
    expect(isFresh('2026-12-23T09:59:00Z', now)).toBe(true);
    expect(isFresh('2026-12-23T09:00:00Z', now)).toBe(false);
  });

  it('names the sender as the receiver does', () => {
    const base = { lang: 'en' as const, profileName: 'Sara', kind: 'text' };
    expect(buildMessagePush({ ...base, nickname: 'Love' })).toEqual({
      title: 'Love',
      body: 'New message',
    });
    expect(buildMessagePush({ ...base, nickname: null }).title).toBe('Sara');
    expect(buildMessagePush({ ...base, nickname: null, profileName: null, lang: 'ar' })).toEqual({
      title: 'شريكك',
      body: 'رسالة جديدة',
    });
  });

  it('never carries the message text, even if a body were passed', () => {
    for (const kind of ['text', 'sticker', 'photo', 'voice', 'sound', 'secret', 'newer']) {
      const input = {
        lang: 'en' as const,
        nickname: null,
        profileName: 'Sara',
        kind,
        body: 'private words',
      };
      expect(JSON.stringify(buildMessagePush(input))).not.toContain('private words');
    }
  });

  it('calls a kind it does not know a new message', () => {
    const base = { nickname: null, profileName: 'Sara', lang: 'en' as const };
    expect(buildMessagePush({ ...base, kind: 'newer' }).body).toBe('New message');
  });

  it('names a photo, a voice note and a sound, never their ids', () => {
    const base = { nickname: null, profileName: 'Sara', lang: 'en' as const };
    expect(['photo', 'voice', 'sound'].map((kind) => buildMessagePush({ ...base, kind }).body)).toEqual(
      ['Photo', 'Voice note', 'A sound'],
    );
  });

  it('says a sticker is a sticker', () => {
    const base = { nickname: null, profileName: 'Sara', kind: 'sticker' };
    expect(buildMessagePush({ ...base, lang: 'ar' }).body).toBe('ملصق');
    expect(buildMessagePush({ ...base, lang: 'en' }).body).toBe('Sticker');
  });
});

describe('secret messages', () => {
  it('are told apart from chat and scheduled messages', () => {
    expect(parseSecretId({ secret_id: ID })).toBe(ID);
    expect(parseSecretId({ secret_id: 'x' })).toBeNull();
    expect(parseSecretId({ message_id: ID })).toBeNull();
    expect(parseMessageId({ secret_id: ID })).toBeNull();
    expect(parseScheduledId({ secret_id: ID })).toBeNull();
  });

  it('carry only ids in the push data', () => {
    expect(buildMessageData('s', { secretId: ID })).toEqual({ spaceId: 's', room: '1', secret: ID });
    expect(buildMessageData('s', { scheduledId: ID })).toEqual({
      spaceId: 's',
      room: '1',
      scheduled: '1',
      arrival: ID,
    });
    expect(buildMessageData('s', {})).toEqual({ spaceId: 's', room: '1' });
  });

  it('are announced only as secret messages', () => {
    const base = { nickname: null, profileName: 'Sara', kind: 'secret' };
    expect(buildMessagePush({ ...base, lang: 'en' }).body).toBe('Secret message');
    expect(buildMessagePush({ ...base, lang: 'ar' }).body).toBe('رسالة سرية');
  });
});
