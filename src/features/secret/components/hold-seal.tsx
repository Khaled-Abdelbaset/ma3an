import { SEAL_SIZE, WaxSeal } from '@/components/ui';
import { useTranslation } from '@/i18n';

import { ENVELOPE_ART } from './envelope-art';

export { SEAL_SIZE };

/**
 * MA3-11 (MO6): the wax seal, pressed and held to break it. Letting go early does nothing. A
 * screen reader's double tap opens too, and the screen also has a plain button.
 */
export function HoldSeal({ disabled, onOpen }: { disabled: boolean; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <WaxSeal
      source={ENVELOPE_ART.seal}
      label={t('secret.hold')}
      disabled={disabled}
      onDone={onOpen}
    />
  );
}
