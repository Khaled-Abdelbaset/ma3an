import { buildExpoPush, genericText, pushLang, shouldHideContent } from './push';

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
  it('asks Android to wake a sleeping phone only when told to', () => {
    expect(buildExpoPush({ ...base, priority: 'high' }).priority).toBe('high');
    expect(buildExpoPush(base)).not.toHaveProperty('priority');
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

describe('shouldHideContent', () => {
  it('never hides a push of a category that is not sensitive', () => {
    expect(shouldHideContent(false, false)).toBe(false);
    expect(shouldHideContent(false, null)).toBe(false);
  });
  it('hides a sensitive push unless previews were consented to', () => {
    expect(shouldHideContent(true, true)).toBe(false);
    expect(shouldHideContent(true, false)).toBe(true);
    expect(shouldHideContent(true, null)).toBe(true);
    expect(shouldHideContent(true, undefined)).toBe(true);
  });
});
