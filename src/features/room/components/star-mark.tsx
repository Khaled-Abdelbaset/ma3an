import { View } from 'react-native';

import { Icon } from '@/components/ui';
import { useTranslation } from '@/i18n';

/** MA3-322: the star of a starred message, in its line of time. Only I can see it. */
export function StarMark() {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={t('stars.marked')}>
      <Icon name="star" size={13} color="textSecondary" />
    </View>
  );
}
