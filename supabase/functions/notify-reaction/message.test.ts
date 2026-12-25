import { buildReactionPush, isFresh, parseReactionId } from './message';

const ID = '11111111-2222-3333-4444-555555555555';

describe('notify-reaction helpers', () => {
  it('accepts only a well-formed reaction id', () => {
    expect(parseReactionId({ reaction_id: ID.toUpperCase() })).toBe(ID);
    expect(parseReactionId({ reaction_id: 'x' })).toBeNull();
    expect(parseReactionId(null)).toBeNull();
  });

  it('pushes only for a reaction added moments ago', () => {
    const now = Date.parse('2026-12-26T12:00:00Z');
    expect(isFresh('2026-12-26T11:59:00Z', now)).toBe(true);
    expect(isFresh('2026-12-26T11:50:00Z', now)).toBe(false);
    expect(isFresh('nonsense', now)).toBe(false);
  });

  it('names the sender as the receiver knows them', () => {
    const push = (nickname: string | null, profileName: string | null) =>
      buildReactionPush({ lang: 'en', target: 'message', nickname, profileName });
    expect(push('Honey', 'Sam')).toEqual({ title: 'Honey', body: 'Reacted to your message' });
    expect(push('  ', 'Sam').title).toBe('Sam');
    expect(push(null, null).title).toBe('Your partner');
  });

  it('says what was reacted to, in the receiver language', () => {
    const base = { nickname: null, profileName: 'x' };
    expect(buildReactionPush({ ...base, lang: 'ar', target: 'status' }).body).toBe(
      'تفاعل جديد على حالتك',
    );
    expect(buildReactionPush({ ...base, lang: 'ar', target: 'message' }).body).toBe(
      'تفاعل جديد على رسالتك',
    );
  });

  it('never carries the emoji, even if one were passed', () => {
    const input = {
      lang: 'en' as const,
      target: 'message' as const,
      nickname: null,
      profileName: 'x',
      emoji: '🎉',
    };
    expect(JSON.stringify(buildReactionPush(input))).not.toContain('🎉');
  });
});
