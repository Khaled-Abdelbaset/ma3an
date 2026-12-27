import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import type { Section } from '../logic';
import { checkWhatsNew, markWhatsNewSeen } from '../storage';

/**
 * Once after an update, for a signed-in person: a few lines on what is new. Closing it any way
 * (button, swipe, back) counts as seen.
 */
export function WhatsNewGate() {
  const signedIn = !!useSession().session;
  return signedIn ? <WhatsNewSheet /> : null;
}

function WhatsNewSheet() {
  const theme = useTheme();
  const { t, language } = useTranslation();
  const [sections, setSections] = useState<Section[] | null>(null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let active = true;
    void checkWhatsNew().then((found) => {
      if (active) setSections(found);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!sections) return null;

  function close() {
    setOpen(false);
    void markWhatsNewSeen();
  }

  return (
    <BottomSheet visible={open} onDismiss={close} accessibilityLabel={t('whatsNew.title')}>
      <View style={[styles.badge, { backgroundColor: theme.coupleSoft }]}>
        <Icon name="heart" size={32} color="couple" />
      </View>
      <AppText variant="heading" accessibilityRole="header" style={styles.center}>
        {t('whatsNew.title')}
      </AppText>
      <AppText color="textSecondary" style={styles.center}>
        {t('whatsNew.subtitle')}
      </AppText>
      {sections.map(({ group, notes }) => (
        <View key={group} style={styles.group}>
          <AppText variant="label" color="textSecondary" accessibilityRole="header">
            {t(`whatsNew.group.${group}`)}
          </AppText>
          {notes.map((note) => (
            <View key={note.en} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: theme.coupleSoft }]}>
                <Icon name={note.icon} size={20} color="couple" />
              </View>
              <AppText style={styles.text}>{note[language]}</AppText>
            </View>
          ))}
        </View>
      ))}
      <Button title={t('whatsNew.done')} size="lg" fullWidth onPress={close} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  group: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  dot: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
});
