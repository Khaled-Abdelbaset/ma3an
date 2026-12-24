import type { IconName } from '@/components/ui';
import { assets } from '@/lib/assetRegistry';

import type { SoundId } from './logic';

/** The built-in sounds: the file and how each one looks. Names are in i18n (`media.sound.*`). */
export const SOUNDS: Record<SoundId, { source: number; icon: IconName }> = {
  heartbeat: { source: assets.heartbeat.source, icon: 'heart-pulse' },
  kiss: { source: assets.kiss.source, icon: 'heart' },
  chime: { source: assets.chime.source, icon: 'bell-outline' },
  bird: { source: assets.bird.source, icon: 'bird' },
  knock: { source: assets.knock.source, icon: 'door' },
};
