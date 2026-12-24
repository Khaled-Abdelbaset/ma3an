import { useQueryClient } from '@tanstack/react-query';
import { useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { NightSky } from '@/features/room/board/components/night-sky';
import { StickerSpace } from '@/features/room/stickers/space-context';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { ThemeTintContext } from '@/hooks/theme-context';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { loadSecret } from '../api';
import { canOpen, type Secret } from '../logic';
import { NIGHT } from '../night';
import { isUnshown } from '../open-requests';
import { Envelope } from './envelope';
import { SecretReader } from './secret-reader';

type Props = {
  spaceId: string;
  secretId: string;
  onClose: () => void;
};

type State =
  | { at: 'loading' }
  | { at: 'failed'; error: string }
  | { at: 'gone' }
  | { at: 'ready'; secret: Secret };

/**
 * One secret over the screen it is on: the Room home when its push was tapped, or the secrets
 * list. Asks first whether it can still be opened, so nobody holds the seal of an empty envelope.
 * Not a `Modal`: the screenshot block covers only the app's own window. Give it the secret's id
 * as its `key`.
 */
export function SecretPopup({ spaceId, secretId, onClose }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { partnerId, partnerName } = useCoupleRoom(spaceId);
  const [state, setState] = useState<State>({ at: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void loadSecret(secretId).then(({ data, error }) => {
      if (!active) return;
      if (error !== null) setState({ at: 'failed', error });
      else if (data && canOpen(data, userId, isUnshown(secretId), Date.now()))
        setState({ at: 'ready', secret: data });
      else setState({ at: 'gone' });
    });
    return () => {
      active = false;
    };
  }, [secretId, userId, attempt]);

  // Another screen came on top (a tapped notification): it must not stay open underneath.
  useEffect(() => navigation.addListener('blur', onClose), [navigation, onClose]);

  // The mark and the list are read again, also when Realtime is not connected.
  useEffect(
    () => () => {
      void client.invalidateQueries({ queryKey: queryKeys.roomUnread(userId, spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.roomSecrets(userId, spaceId) });
    },
    [client, userId, spaceId],
  );

  const ready = state.at === 'ready';
  // The reader has its own answer to the back button.
  useEffect(() => {
    if (ready) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [ready, onClose]);

  const gone = useCallback(() => setState({ at: 'gone' }), []);

  return (
    <ThemeTintContext.Provider value={NIGHT}>
      <View
        accessibilityViewIsModal
        style={[
          StyleSheet.absoluteFill,
          styles.night,
          {
            paddingTop: insets.top + Spacing.three,
            paddingBottom: insets.bottom + Spacing.three,
          },
        ]}
      >
        <StatusBar style="light" />
        <NightSky />
        <View style={styles.column}>
          {state.at === 'ready' ? (
            // A photo sticker's file is in this Room's folder.
            <StickerSpace.Provider value={spaceId}>
              <SecretReader
                secret={state.secret}
                // It may be from a partner who has left since.
                senderName={state.secret.sender_id === partnerId ? partnerName : t('common.member')}
                onGone={gone}
                onClose={onClose}
              />
            </StickerSpace.Provider>
          ) : state.at === 'loading' ? (
            <View style={styles.middle}>
              <ActivityIndicator color={NIGHT.primary} accessibilityLabel={t('room.loading')} />
            </View>
          ) : (
            <>
              <View style={styles.middle}>
                <Envelope width={160} open={state.at === 'gone'} />
                <AppText variant="heading" accessibilityRole="header" style={styles.text}>
                  {state.at === 'gone' ? t('secret.gone') : state.error}
                </AppText>
              </View>
              {state.at === 'failed' ? (
                <Button
                  title={t('common.retry')}
                  size="lg"
                  fullWidth
                  onPress={() => {
                    setState({ at: 'loading' });
                    setAttempt(attempt + 1);
                  }}
                />
              ) : null}
              <Button title={t('secret.close')} variant="secondary" fullWidth onPress={onClose} />
            </>
          )}
        </View>
      </View>
    </ThemeTintContext.Provider>
  );
}

const styles = StyleSheet.create({
  night: { backgroundColor: NIGHT.background },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  text: { textAlign: 'center' },
});
