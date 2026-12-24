import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Icon, type IconName } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import { itemsToAsk, parseAsked, withAsked, type SetupItem } from '../logic';
import { useSetupItems } from '../use-setup-items';

const ICONS: Record<SetupItem, IconName> = {
  notifications: 'bell-ring-outline',
  read_receipts: 'check-all',
  mood_sharing: 'emoticon-happy-outline',
  push_previews: 'message-text-outline',
};

const askedKey = (userId: string) => `ma3an.permissions.asked.${userId}`;

/**
 * After install, or after an update that adds an item: one warm question per screen for each
 * thing still off. Nothing is turned on without the tap on "Turn on"; either answer is
 * remembered on the phone, so each item is asked once. The settings card covers the rest.
 */
export function PermissionsGate() {
  const userId = useSession().session?.user.id;
  return userId ? <PermissionsFlow key={userId} userId={userId} /> : null;
}

function PermissionsFlow({ userId }: { userId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { off, blocked, error, turnOn } = useSetupItems();
  const [asked, setAsked] = useState<string[] | null>(null);
  // The item being turned on: the optimistic switch must not move to the next screen early.
  const [busy, setBusy] = useState<SetupItem | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(askedKey(userId))
      .then((raw) => {
        if (active) setAsked(parseAsked(raw));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId]);

  const item = busy ?? (off && asked ? itemsToAsk(off, asked)[0] : undefined);
  if (!item || !asked) return null;

  async function answer(current: SetupItem, known: string[], allow: boolean) {
    setBusy(current);
    const done = allow ? await turnOn(current) : true;
    if (done) {
      const next = withAsked(known, current);
      setAsked(next);
      await AsyncStorage.setItem(askedKey(userId), JSON.stringify(next)).catch(() => undefined);
    }
    setBusy(null);
  }

  const later = () => {
    if (!busy) void answer(item, asked, false);
  };

  return (
    <Modal visible animationType="fade" onRequestClose={later}>
      <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.badge, { backgroundColor: theme.coupleSoft }]}>
            <Icon name={ICONS[item]} size={48} color="couple" />
          </View>
          <AppText variant="title" accessibilityRole="header" style={styles.center}>
            {t(`setup.${item}.title`)}
          </AppText>
          <AppText color="textSecondary" style={styles.center}>
            {t(`setup.${item}.body`)}
          </AppText>
          {item === 'notifications' && blocked ? (
            <AppText variant="caption" color="textSecondary" style={styles.center}>
              {t('setup.blocked')}
            </AppText>
          ) : null}
        </ScrollView>
        <View style={styles.actions}>
          {error ? <Banner tone="error" message={error} /> : null}
          <Button
            title={t('setup.turnOn')}
            size="lg"
            fullWidth
            loading={busy !== null}
            onPress={() => void answer(item, asked, true)}
          />
          <Button
            title={t('setup.notNow')}
            variant="ghost"
            fullWidth
            disabled={busy !== null}
            onPress={later}
          />
          <AppText variant="caption" color="textSecondary" style={styles.center}>
            {t('setup.changeLater')}
          </AppText>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  badge: {
    width: 112,
    height: 112,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  actions: { gap: Spacing.two, padding: Spacing.three },
});
