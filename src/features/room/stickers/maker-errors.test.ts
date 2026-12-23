import { t } from '@/i18n';

import { makerErrorMessage } from './maker-errors';

describe('sticker maker errors', () => {
  it('explains no Play services, offline and a failed download', () => {
    expect(makerErrorMessage({ code: 'ERR_NO_PLAY_SERVICES' })).toBe(t('sticker.err.noPlay'));
    expect(makerErrorMessage({ code: 'ERR_OFFLINE' })).toBe(t('sticker.err.offline'));
    expect(makerErrorMessage({ code: 'ERR_DOWNLOAD' })).toBe(t('sticker.err.download'));
    expect(makerErrorMessage(new Error('x'))).toBe(t('sticker.err.make'));
  });
});
