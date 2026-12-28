import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Drawer } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useKeyboardOpen } from '@/hooks/use-keyboard-open';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { EmojiBrowser } from './emoji-browser';

/** How much of the screen the drawer covers when it opens. */
const LOW_SHARE = 0.55;

/**
 * Every emoji in a drawer over the chat, the last used first: a swipe up opens it taller, a swipe
 * down or a tap outside closes it. One tap reacts and closes.
 */
export function MoreReactionsSheet({
  visible,
  userId,
  mine,
  onPick,
  onClose,
}: {
  visible: boolean;
  userId: string;
  mine: string | null;
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const keyboardOpen = useKeyboardOpen();
  const [mounted, setMounted] = useState(visible);
  /** The height above the keyboard. */
  const [area, setArea] = useState(window.height);
  if (visible && !mounted) setMounted(true);
  const inset = keyboardOpen ? 0 : insets.bottom;
  const high = area - insets.top - Spacing.two - inset;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('ui.sheet.close')}
          />
          <View
            pointerEvents="box-none"
            style={styles.root}
            onLayout={(e) => setArea(e.nativeEvent.layout.height)}
          >
            <View
              accessibilityViewIsModal
              accessibilityLabel={t('reaction.moreTitle')}
              onAccessibilityEscape={onClose}
            >
              <Drawer
                open={visible}
                low={Math.round(window.height * LOW_SHARE)}
                high={high}
                inset={inset}
                // The sheet covers the screen and lifts itself above the keyboard.
                keyboardOpen={false}
                onClose={onClose}
                onClosed={() => setMounted(false)}
                color={theme.surface}
              >
                <EmojiBrowser searchable userId={userId} selected={mine} onPick={onPick} />
              </Drawer>
            </View>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
});
