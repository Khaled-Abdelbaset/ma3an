import {
  canOpen,
  isSealed,
  opensLeft,
  OPENING,
  showForMs,
  splitSecrets,
  TIMER_MAX,
  type Secret,
  VOICE_SECRET_MAX_BYTES,
  VOICE_SECRET_MAX_MS,
  voiceUri,
  hasContent,
} from './logic';

const AT = '2026-12-24T10:00:00.000Z';
const T = Date.parse(AT);
const ME = 'me';

function secret(over: Partial<Secret> = {}): Secret {
  return {
    id: 'x',
    sender_id: 'partner',
    kind: 'text',
    seconds: null,
    sent_at: AT,
    opened_at: null,
    wiped_at: null,
    taken_back_at: null,
    ...over,
  };
}
const later = (minutes: number) => new Date(T + minutes * 60_000).toISOString();
const never = () => false;

describe('isSealed', () => {
  it('is over once opened, wiped or taken back', () => {
    expect(isSealed(secret())).toBe(true);
    expect(isSealed(secret({ opened_at: AT }))).toBe(false);
    expect(isSealed(secret({ wiped_at: AT }))).toBe(false);
    expect(isSealed(secret({ taken_back_at: AT, wiped_at: AT }))).toBe(false);
  });
});

describe('canOpen', () => {
  it('opens only a sealed one of my partner, however old', () => {
    expect(canOpen(secret(), ME, false, T + 1e11)).toBe(true);
    expect(canOpen(secret({ sender_id: ME }), ME, false, T)).toBe(false);
    expect(canOpen(secret({ opened_at: AT, wiped_at: AT }), ME, true, T)).toBe(false);
    expect(canOpen(secret({ taken_back_at: AT, wiped_at: AT }), ME, false, T)).toBe(false);
  });

  it('retries a lost answer only while the server keeps the words', () => {
    const once = secret({ opened_at: AT });
    expect(canOpen(once, ME, false, T + 1000)).toBe(false);
    expect(canOpen(once, ME, true, T + 119_999)).toBe(true);
    expect(canOpen(once, ME, true, T + 120_000)).toBe(false);
    const timed = secret({ opened_at: AT, seconds: 5 });
    expect(canOpen(timed, ME, true, T + 34_999)).toBe(true);
    expect(canOpen(timed, ME, true, T + 35_000)).toBe(false);
  });
});

describe('splitSecrets', () => {
  it('lists what waits for me oldest first, and the rest as history', () => {
    const list = [
      secret({ id: 'new', sent_at: later(9) }),
      secret({ id: 'old', sent_at: later(1) }),
      secret({ id: 'opened-early', opened_at: later(2), wiped_at: later(3) }),
      secret({ id: 'opened-late', sender_id: ME, opened_at: later(8), wiped_at: later(8) }),
      secret({ id: 'mine-sealed', sender_id: ME }),
    ];
    const { forMe, history } = splitSecrets(list, ME, never, T);
    expect(forMe.map((s) => s.id)).toEqual(['old', 'new']);
    expect(history.map((s) => s.id)).toEqual(['mine-sealed', 'opened-late', 'opened-early']);
  });

  it('hides what was taken back, and what vanished unread from the one it was for', () => {
    const list = [
      secret({ id: 'back', sender_id: ME, taken_back_at: AT, wiped_at: AT }),
      secret({ id: 'lost', wiped_at: AT }),
      secret({ id: 'my-lost', sender_id: ME, wiped_at: AT }),
    ];
    const { forMe, history } = splitSecrets(list, ME, never, T);
    expect(forMe).toEqual([]);
    expect(history.map((s) => s.id)).toEqual(['my-lost']);
  });

  it('keeps one whose answer was lost among those to open', () => {
    const list = [secret({ opened_at: AT })];
    expect(splitSecrets(list, ME, () => true, T + 1000).forMe).toHaveLength(1);
    expect(splitSecrets(list, ME, never, T + 1000).history).toHaveLength(1);
  });
});

describe('showForMs', () => {
  it('gives a timer its full seconds after the longest opening', () => {
    const opening = OPENING.seal + OPENING.flap + OPENING.letter + OPENING.words;
    for (const seconds of [3, TIMER_MAX]) {
      expect(showForMs(seconds, (seconds + 30) * 1000, opening)).toBe(seconds * 1000);
    }
  });

  it('never outlives the server', () => {
    expect(showForMs(5, 2000, 500)).toBe(1500);
    expect(showForMs(5, 2000, 3000)).toBe(0);
    expect(showForMs(null, 120_000, 2000)).toBe(118_000);
  });
});

describe('voice secrets', () => {
  it('plays from memory, as a data link', () => {
    expect(voiceUri('AAAA')).toBe('data:audio/mp4;base64,AAAA');
  });

  it('keeps the limits the database checks', () => {
    expect(VOICE_SECRET_MAX_MS).toBe(10_000);
    expect(VOICE_SECRET_MAX_BYTES).toBe(102400);
  });
});

describe('a secret with several opens', () => {
  const T0 = Date.parse('2026-12-26T12:00:00Z');
  const base = {
    id: 's',
    sender_id: 'them',
    kind: 'voice',
    seconds: null,
    sent_at: new Date(T0).toISOString(),
    opened_at: new Date(T0).toISOString(),
    wiped_at: null,
    taken_back_at: null,
    max_opens: 3,
    opens_used: 1,
  };

  it('can be opened while opens are left', () => {
    expect(opensLeft(base)).toBe(2);
    expect(canOpen(base, 'me', false, T0 + 86_400_000)).toBe(true);
    expect(canOpen(base, 'them', false, T0)).toBe(false);
  });

  it('cannot once they are used up or it was removed', () => {
    expect(canOpen({ ...base, opens_used: 3 }, 'me', false, T0 + 86_400_000)).toBe(false);
    expect(opensLeft({ ...base, wiped_at: base.sent_at })).toBe(0);
  });

  it('is in the history, not waiting, after its first open', () => {
    const { forMe, history } = splitSecrets([base], 'me', () => false, T0);
    expect(forMe).toEqual([]);
    expect(history).toEqual([base]);
  });
});

describe('hasContent', () => {
  it('lets a recorded voice be sealed on the last step', () => {
    expect(hasContent('vanish', true, false, '')).toBe(true);
  });
  it('needs a recording, a sticker or words', () => {
    expect(hasContent('record', false, false, '')).toBe(false);
    expect(hasContent('vanish', false, false, '  ')).toBe(false);
    expect(hasContent('vanish', false, true, '')).toBe(true);
    expect(hasContent('write', false, false, 'hi')).toBe(true);
  });
});
