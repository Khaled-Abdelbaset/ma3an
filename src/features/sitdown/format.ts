import type { IconName } from '@/components/ui';
import type { MessageKey } from '@/i18n';

import type { Category, Face } from './types';

export const CATEGORY_ICON: Record<Category, IconName> = {
  good: 'flower',
  bothered: 'weather-cloudy',
  change: 'autorenew',
  add: 'sprout',
  moment: 'star-four-points',
};

export const categoryLabel = (category: Category): MessageKey => `sit.category.${category}`;

export const FACE_EMOJI: Record<Face, string> = {
  lovely: '🥰',
  good: '🙂',
  fine: '😐',
  tired: '😮‍💨',
  upset: '😔',
};

export const faceLabel = (face: Face): MessageKey => `sit.face.${face}`;
