import { buildExpoPush, genericText, pushLang } from './push';

const base = {
  to: 'ExponentPushToken[x]',
  channelId: 'habit_added_v1',
  lang: 'en' as const,
  title: 'Home',
  body: 'Sara added: Fajr',
  data: { spaceId: 's1' },
};

describe('buildExpoPush', () => {
  it('carries the text, the channel and the routing data', () => {
    expect(buildExpoPush(base)).toEqual({
      to: base.to,
      title: 'Home',
      body: 'Sara added: Fajr',
      sound: 'default',
      channelId: 'habit_added_v1',
      data: { spaceId: 's1' },
    });
  });
  it('hides the content but keeps routing when asked, in the receiver language', () => {
    const hidden = buildExpoPush({ ...base, hideContent: true });
    expect(hidden.title).toBe('Ma3an');
    expect(hidden.body).toBe('You have a new notification');
    expect(hidden.data).toEqual({ spaceId: 's1' });
    expect(buildExpoPush({ ...base, lang: 'ar', hideContent: true }).body).toBe('لديك إشعار جديد');
    expect(JSON.stringify(hidden)).not.toContain('Sara');
  });
});

describe('pushLang and genericText', () => {
  it('defaults to Arabic', () => {
    expect(pushLang('en')).toBe('en');
    expect(pushLang('ar')).toBe('ar');
    expect(pushLang(undefined)).toBe('ar');
    expect(genericText('ar').title).toBe('معًا');
  });
});
