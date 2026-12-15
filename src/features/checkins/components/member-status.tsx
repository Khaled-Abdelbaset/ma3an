import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { displayName, statusText, type MemberStatus, type PersonNames } from '../people';
import type { HabitRow } from '../types';

/** Every member's avatar, name and state ("Finished at 7:40 AM", "30 / 100") under a habit. */
export function MemberStatusList({
  statuses,
  habit,
  userId,
  names,
}: {
  statuses: MemberStatus[];
  habit: Pick<HabitRow, 'kind' | 'target'>;
  userId: string | undefined;
  names: PersonNames;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      {statuses.map((status) => {
        const name = status.userId === userId ? t('common.you') : displayName(status.userId, names);
        const text = statusText(status, habit);
        return (
          <View
            key={status.userId}
            accessible
            accessibilityLabel={`${name}, ${text}`}
            style={styles.item}
          >
            <View>
              <Avatar name={name} size={32} />
              {status.finished ? (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: theme.success, borderColor: theme.surface },
                  ]}
                >
                  <Icon name="check" size={10} color={theme.surface} />
                </View>
              ) : null}
            </View>
            <View style={styles.texts}>
              <AppText variant="label" numberOfLines={1}>
                {name}
              </AppText>
              <AppText
                variant="caption"
                color={status.finished ? 'success' : 'textSecondary'}
                numberOfLines={1}
              >
                {text}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.two },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '100%' },
  texts: { flexShrink: 1 },
  badge: {
    position: 'absolute',
    end: -3,
    bottom: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
