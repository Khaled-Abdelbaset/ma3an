import { SwitchRow } from '@/components/ui';
import { useTranslation } from '@/i18n/use-translation';
import type { MessageKey } from '@/i18n/core';

import { isCategoryEnabled, type CategoryId, type PrefRow } from '../channels';
import { settingsCategories } from '../logic';

type Props = {
  prefs: readonly PrefRow[];
  /** Null shows and sets the general ("all spaces") switches. */
  spaceId: string | null;
  onChange: (category: CategoryId, enabled: boolean) => void;
  /** Per category subtitle, e.g. "Set for this space"; the category's own hint by default. */
  subtitleFor?: (category: CategoryId) => string | undefined;
  /** Which switches to show; every live category by default. */
  categories?: readonly CategoryId[];
};

/** One switch per push category, for all spaces or for one space. */
export function CategorySwitches({ prefs, spaceId, onChange, subtitleFor, categories }: Props) {
  const { t } = useTranslation();
  return (
    <>
      {(categories ?? settingsCategories()).map((category) => (
        <SwitchRow
          key={category}
          title={t(
            // In a space (Tasks) the pings are only the habit reminders between members.
            spaceId && category === 'ping'
              ? 'notif.space.ping'
              : (`notif.category.${category}` as MessageKey),
          )}
          subtitle={subtitleFor?.(category) ?? t(`notif.category.${category}.hint` as MessageKey)}
          value={isCategoryEnabled(prefs, category, spaceId)}
          onValueChange={(value) => onChange(category, value)}
        />
      ))}
    </>
  );
}
