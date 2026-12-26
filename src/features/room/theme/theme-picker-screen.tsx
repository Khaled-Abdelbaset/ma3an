import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Icon, OfflineBanner, ScreenHeader } from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { Colors, MaxContentWidth, MinTarget, Radius, Spacing } from '@/constants/theme';
import { RoomMood } from '@/features/status/components/room-mood';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { ColorPicker } from '../board/components/color-picker';
import { useCoupleRoom } from '../use-couple-room';
import { CHAT_PRESETS, type ChatPresetId } from './palette';
import { useChatThemeChoice, useChatTint } from './use-chat-theme';

const CHOICES: { id: 'none' | ChatPresetId; color: string | null }[] = [
  { id: 'none', color: null },
  ...(Object.keys(CHAT_PRESETS) as ChatPresetId[]).map((id) => ({ id, color: CHAT_PRESETS[id] })),
];

/** The screen is drawn exactly as the chat will be, so every choice is its own preview. */
export function ThemePickerScreen({ spaceId }: { spaceId: string }) {
  const tint = useChatTint(spaceId);
  return (
    <RoomMood spaceId={spaceId} theme={tint}>
      <Picker spaceId={spaceId} />
    </RoomMood>
  );
}

/** Two bubbles and a reply, as they look in the chat. */
function Preview() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={styles.preview}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.bubble, styles.theirs, { backgroundColor: theme.pill }]}>
        <AppText>{t('chatTheme.previewTheirs')}</AppText>
      </View>
      <View style={[styles.quote, { backgroundColor: theme.surfaceSoft }]}>
        <View style={[styles.line, { backgroundColor: theme.couple }]} />
        <AppText variant="caption" color="textSecondary">
          {t('chatTheme.previewTheirs')}
        </AppText>
      </View>
      <View style={[styles.bubble, styles.mine, { backgroundColor: theme.blush }]}>
        <AppText>{t('chatTheme.previewMine')}</AppText>
      </View>
    </View>
  );
}

function Picker({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  // Sends me home if this is not my Room.
  useCoupleRoom(spaceId);
  const { color, choose, failed } = useChatThemeChoice(spaceId);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('chatTheme.title')} onBack={() => router.back()} />
      <OfflineBanner />
      {failed ? <Banner tone="error" message={t('chatTheme.failed')} /> : null}
      <Preview />
      <AppText variant="caption" color="textSecondary">
        {t('chatTheme.shared')}
      </AppText>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {CHOICES.map((choice) => {
          const chosen = choice.color === color;
          return (
            <Pressable
              key={choice.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={t(`chatTheme.${choice.id}`)}
              onPress={() => void choose(choice.color)}
              style={styles.choice}
            >
              <View style={[styles.ring, { borderColor: chosen ? theme.text : 'transparent' }]}>
                <View
                  style={[styles.dot, { backgroundColor: choice.color ?? Colors.light.couple }]}
                >
                  {chosen ? <Icon name="check" size={20} color="#FFFFFF" /> : null}
                </View>
              </View>
              <AppText variant="caption" numberOfLines={1}>
                {t(`chatTheme.${choice.id}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="heading">{t('chatTheme.custom')}</AppText>
      <ColorPicker onUse={(hex) => void choose(hex)} hexColor={theme.textSecondary} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  preview: { gap: Spacing.one, paddingVertical: Spacing.two },
  bubble: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: SOFT_RADIUS,
  },
  theirs: { alignSelf: 'flex-start' },
  mine: { alignSelf: 'flex-end' },
  quote: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
    borderRadius: Radius.md,
  },
  line: { width: 3, alignSelf: 'stretch', borderRadius: Radius.pill },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  choice: { width: 88, minHeight: MinTarget, alignItems: 'center', gap: Spacing.half },
  ring: { padding: 3, borderWidth: 2, borderRadius: Radius.pill },
  dot: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
