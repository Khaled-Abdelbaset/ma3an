import type { partnerAr } from './partner.ar';

/** MA3-322: the partner's page, starred messages and the chat's photos. */
export const partnerEn: Record<keyof typeof partnerAr, string> = {
  'partner.open': "{name}'s page",
  'partner.title': 'About {name}',
  'partner.realName': 'Name: {name}',
  'partner.noStatus': 'No status right now',
  'partner.pinned': 'Pinned',
  'partner.starred': 'Starred',
  'partner.photos': 'Photos',
  'partner.settings': 'Room settings',
  'stars.add': 'Star',
  'stars.remove': 'Remove star',
  'stars.marked': 'Starred, only you can see it',
  'stars.title': 'Starred messages',
  'stars.private': 'Your stars are yours alone. Your partner never knows.',
  'stars.emptyTitle': 'No starred messages',
  'stars.emptyMessage': 'Press and hold a message, then choose “Star” to keep it here.',
  'stars.limit': 'You have the most stars there can be. Remove some first.',
  'stars.failed': 'The star was not saved. Try again.',
  'stars.loadFailed': 'Your starred messages did not load.',
  'photos.title': 'Photos',
  'photos.emptyTitle': 'No photos yet',
  'photos.emptyMessage': 'Photos you two send in the chat show up here.',
  'photos.loadFailed': 'The photos did not load.',
  'photos.a11y': 'Photo, {when}',
};
