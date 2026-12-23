import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Banner, Button, ScreenHeader } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import * as outbox from '@/features/room/outbox';
import { saveSticker } from '@/features/room/stickers/photo-api';
import { photoItemId } from '@/features/room/stickers/photo';
import { useStickerHistory } from '@/features/room/stickers/use-sticker-history';
import { useStickerMaker } from '@/features/room/stickers/use-sticker-maker';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/query/keys';

/** MA3-249: photo to sticker. The result is shown on both chat backgrounds before saving. */
export default function MakeStickerScreen() {
  const { id: spaceId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const { used } = useStickerHistory(userId);
  const { state, pick, wholePhoto } = useStickerMaker();
  const [saving, setSaving] = useState<'send' | 'keep' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(send: boolean) {
    if (state.step !== 'ready' || saving) return;
    setSaving(send ? 'send' : 'keep');
    setError(null);
    let failed: string | null;
    try {
      const webp = await (await fetch(state.sticker)).arrayBuffer();
      failed = (await saveSticker(spaceId, state.id, webp)).error;
    } catch {
      failed = t('sticker.err.save');
    }
    if (failed !== null) {
      setSaving(null);
      setError(failed);
      return;
    }
    void client.invalidateQueries({ queryKey: queryKeys.roomStickers(userId, spaceId) });
    if (send) {
      const itemId = photoItemId(state.id);
      used(itemId);
      void outbox.sendSticker({ client, userId, spaceId }, itemId);
    }
    router.back();
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={t('sticker.make.title')} onBack={() => router.back()} />

        {state.step === 'start' ? (
          <>
            <AppText>{t('sticker.make.intro')}</AppText>
            {state.error ? <Banner tone="error" message={state.error} /> : null}
            <Button title={t('sticker.make.pick')} icon="image-outline" onPress={pick} />
          </>
        ) : state.step === 'downloading' || state.step === 'making' ? (
          <View style={styles.busy} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={theme.primary} />
            <AppText style={styles.center}>
              {state.step === 'making'
                ? t('sticker.make.working')
                : state.progress === null
                  ? t('sticker.make.preparing')
                  : t('sticker.make.downloading', {
                      percent: formatNumber(Math.round(state.progress * 100)),
                    })}
            </AppText>
          </View>
        ) : state.step === 'nothing' ? (
          <>
            <Banner tone="warning" message={t('sticker.make.nothing')} />
            <Button title={t('sticker.make.whole')} onPress={() => wholePhoto(state.photo)} />
            <Button title={t('sticker.make.another')} variant="secondary" onPress={pick} />
          </>
        ) : (
          <>
            <View style={styles.previews}>
              {[Colors.light.background, Colors.dark.background].map((background) => (
                <View
                  key={background}
                  style={[
                    styles.preview,
                    { backgroundColor: background, borderColor: theme.border },
                  ]}
                >
                  <Image
                    source={state.sticker}
                    style={styles.image}
                    contentFit="contain"
                    accessibilityLabel={t('sticker.one')}
                  />
                </View>
              ))}
            </View>
            {error ? <Banner tone="error" message={error} /> : null}
            <Button
              title={t('sticker.make.saveSend')}
              icon="send"
              loading={saving === 'send'}
              disabled={saving !== null}
              onPress={() => save(true)}
            />
            <Button
              title={t('sticker.make.save')}
              variant="secondary"
              loading={saving === 'keep'}
              disabled={saving !== null}
              onPress={() => save(false)}
            />
            <Button
              title={t('sticker.make.another')}
              variant="ghost"
              disabled={saving !== null}
              onPress={pick}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  busy: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.five },
  center: { textAlign: 'center' },
  previews: { flexDirection: 'row', gap: Spacing.two },
  preview: {
    flex: 1,
    aspectRatio: 1,
    padding: Spacing.two,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  image: { flex: 1 },
});
