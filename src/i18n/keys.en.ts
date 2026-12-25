import type { keysAr } from './keys.ar';

/** MA3-322 (PB3): the phone keys, their notices and the safety code. */
export const keysEn: Record<keyof typeof keysAr, string> = {
  'keys.safetyTitle': 'Safety code',
  'keys.safetyHint':
    'Compare this code on both phones. If it matches, each phone has the other’s real key.',
  'keys.safetyA11y': 'Safety code: {code}',
  'keys.waitingPartner': 'Waiting for your partner to update',
  'keys.unavailable': 'We couldn’t check just now.',
  'keys.newPhoneTitle': 'A new phone?',
  'keys.newPhoneBody':
    'Your Room key is on your previous phone. Restore it from your Google Drive backup if you made one. Or start fresh on this phone: messages protected for your previous phone may then not open here, and your partner will see that you are on a new phone.',
  'keys.restore': 'Restore from Google Drive',
  'keys.startFresh': 'Start fresh',
  'keys.later': 'Not now',
  'keys.startFailed': 'That didn’t work. Check your internet and try again.',
  'keys.choiceNeeded': 'This phone has no key yet.',
  'keys.replacedTitle': 'Another phone',
  'keys.replaced': 'This account is now used on another phone.',
  'keys.partnerNewPhone': '{name} is on a new phone. Compare the safety code in Room settings.',
  'keys.roomLocked': 'Waiting for your partner to open the app.',
  'keys.shareRoomTitle': "Let {name} see your Room's details?",
  'keys.shareRoomBody':
    'Dates, drawings, names and the lock question are encrypted. Say yes only if you know {name} has a new phone or has just started using the app.',
  'keys.shareRoomYes': 'Yes, let them',
  'keys.unreadable': 'Could not open this message',
  'keys.secretLost': 'Can no longer be opened',
};
