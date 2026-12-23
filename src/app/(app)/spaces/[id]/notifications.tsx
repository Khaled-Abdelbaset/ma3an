import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Banner, Button, FormSection, ScreenHeader, Skeleton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { CategorySwitches } from '@/features/notifications/components/category-switches';
import {
  minuteToTime,
  settingsCategories,
  spaceCategories,
  spaceOverrideCount,
} from '@/features/notifications/logic';
import { useNotificationSettings } from '@/features/notifications/use-notification-settings';
import { formatReminderTime } from '@/features/reminders/time';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n/use-translation';

/** P2: mute a busy space, or some kinds of notification in it, without leaving it. */
export default function SpaceNotificationsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { clock } = useTimeFormat();
  const { spaces } = useSpaces();
  const { prefs, quiet, loaded, error, reload, setCategory, resetSpace } =
    useNotificationSettings();
  const space = spaces.find((s) => s.id === id);
  const own = id ? spaceOverrideCount(prefs, id) : 0;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title={t('notif.space.title', { space: space?.title ?? '' })}
          onBack={() => router.back()}
        />

        {error ? (
          <>
            <Banner tone="error" message={error} />
            <Button title={t('common.retry')} icon="refresh" variant="secondary" onPress={reload} />
          </>
        ) : null}

        {!loaded || !id ? (
          <Skeleton height={200} radius={16} />
        ) : (
          <>
            <FormSection description={t('notif.space.hint')}>
              <CategorySwitches
                prefs={prefs}
                spaceId={id}
                categories={spaceCategories()}
                onChange={(category, enabled) => setCategory(category, id, enabled)}
                subtitleFor={(category) =>
                  prefs.some((row) => row.category === category && row.space_id === id)
                    ? t('notif.space.custom')
                    : t('notif.space.follows')
                }
              />
              {own > 0 ? (
                <Button
                  title={t('notif.space.reset')}
                  icon="restore"
                  variant="ghost"
                  onPress={() => resetSpace(id, settingsCategories())}
                />
              ) : null}
            </FormSection>

            <FormSection title={t('notif.quiet.title')} description={t('notif.space.quiet')}>
              <AppText variant="body">
                {quiet.enabled
                  ? t('notif.space.quietOn', {
                      from: formatReminderTime(minuteToTime(quiet.start_minute), clock),
                      to: formatReminderTime(minuteToTime(quiet.end_minute), clock),
                    })
                  : t('notif.space.quietOff')}
              </AppText>
              <Button
                title={t('notif.space.openGeneral')}
                icon="cog-outline"
                variant="secondary"
                onPress={() => router.push('/notifications' as Href)}
              />
            </FormSection>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
});
