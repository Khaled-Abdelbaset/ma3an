import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  FormSection,
  Icon,
  ListRow,
  Skeleton,
  SwitchRow,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { CategorySwitches } from '@/features/notifications/components/category-switches';
import {
  isEmptyWindow,
  minuteToTime,
  spaceOverrideCount,
  timeToMinute,
} from '@/features/notifications/logic';
import { useNotificationSettings } from '@/features/notifications/use-notification-settings';
import { TimePickerSheet } from '@/features/reminders/components/time-picker-sheet';
import { formatReminderTime } from '@/features/reminders/time';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n/use-translation';

/** P2 / X5: what reaches me, on every space, plus quiet hours and a door to each space's own setting. */
export default function NotificationSettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { clock } = useTimeFormat();
  const { spaces } = useSpaces();
  const { prefs, quiet, loaded, error, reload, setCategory, changeQuiet } =
    useNotificationSettings();
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);

  return (
    <WarmScreen>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content}>
          <WarmTitle title={t('notif.title')} onBack={() => router.back()} />

          {error ? (
            <>
              <Banner tone="error" message={error} />
              <Button
                title={t('common.retry')}
                icon="refresh"
                variant="secondary"
                onPress={reload}
              />
            </>
          ) : null}

          {!loaded ? (
            <>
              <Skeleton height={180} radius={16} />
              <Skeleton height={120} radius={16} />
            </>
          ) : (
            <>
              <FormSection title={t('notif.general.title')} description={t('notif.general.hint')}>
                <CategorySwitches
                  prefs={prefs}
                  spaceId={null}
                  onChange={(category, enabled) => setCategory(category, null, enabled)}
                />
              </FormSection>

              <FormSection title={t('notif.quiet.title')} description={t('notif.quiet.hint')}>
                <SwitchRow
                  title={t('notif.quiet.enable')}
                  value={quiet.enabled}
                  onValueChange={(enabled) => changeQuiet({ enabled })}
                />
                {quiet.enabled ? (
                  <>
                    <ListRow
                      title={t('notif.quiet.from')}
                      height={48}
                      trailing={
                        <AppText variant="bodyStrong" color="primary">
                          {formatReminderTime(minuteToTime(quiet.start_minute), clock)}
                        </AppText>
                      }
                      onPress={() => setPicking('start')}
                    />
                    <ListRow
                      title={t('notif.quiet.to')}
                      height={48}
                      trailing={
                        <AppText variant="bodyStrong" color="primary">
                          {formatReminderTime(minuteToTime(quiet.end_minute), clock)}
                        </AppText>
                      }
                      onPress={() => setPicking('end')}
                    />
                    {isEmptyWindow(quiet) ? (
                      <Banner tone="warning" message={t('notif.quiet.empty')} />
                    ) : null}
                    <AppText variant="caption" color="textSecondary" style={styles.ltr}>
                      {t('notif.quiet.zone', { zone: quiet.timezone })}
                    </AppText>
                  </>
                ) : null}
              </FormSection>

              {spaces.length > 0 ? (
                <FormSection title={t('notif.spaces.title')} description={t('notif.spaces.hint')}>
                  {spaces.map((space) => {
                    const own = spaceOverrideCount(prefs, space.id);
                    return (
                      <ListRow
                        key={space.id}
                        title={space.title}
                        subtitle={
                          own > 0 ? t('notif.spaces.own', { count: own }) : t('notif.spaces.same')
                        }
                        height={56}
                        trailing={<Icon name="chevron-right" color="textSecondary" />}
                        onPress={() => router.push(`/spaces/${space.id}/notifications` as Href)}
                      />
                    );
                  })}
                </FormSection>
              ) : null}
            </>
          )}
        </ScrollView>

        <TimePickerSheet
          visible={picking !== null}
          title={picking === 'end' ? t('notif.quiet.pickEnd') : t('notif.quiet.pickStart')}
          allowNone={false}
          value={minuteToTime(picking === 'end' ? quiet.end_minute : quiet.start_minute)}
          onChange={(time) => {
            if (!time) return;
            changeQuiet(
              picking === 'end'
                ? { end_minute: timeToMinute(time) }
                : { start_minute: timeToMinute(time) },
            );
          }}
          onDismiss={() => setPicking(null)}
        />
      </SafeAreaView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  ltr: { writingDirection: 'ltr' },
});
