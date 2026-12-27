import { Image } from 'expo-image';
import { useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { clampPan, clampZoom } from '../zoom';

type Props = {
  source: { uri: string; cacheKey?: string } | null;
  onClose: () => void;
};

const DOUBLE_TAP_MS = 300;

function spread(event: GestureResponderEvent): number {
  const [a, b] = event.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/** Pinch and drag with React Native's own responder: no gesture library to set up. */
function Zoomable({ source }: { source: NonNullable<Props['source']> }) {
  const { width, height } = useWindowDimensions();
  const [scale] = useState(() => new Animated.Value(1));
  const [move] = useState(() => new Animated.ValueXY());
  const [pan] = useState(() => {
    let zoom = 1;
    let offset = { x: 0, y: 0 };
    // Where the current gesture began; reset when a finger is added or lifted.
    let base = { zoom: 1, x: 0, y: 0, spread: 0, dx: 0, dy: 0, fingers: 0 };
    let lastTap = 0;
    const show = () => {
      scale.setValue(zoom);
      move.setValue(offset);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        base.fingers = 0;
      },
      onPanResponderMove: (event, g) => {
        const fingers = event.nativeEvent.touches.length;
        if (fingers !== base.fingers) {
          const between = fingers > 1 ? spread(event) : 0;
          base = { zoom, ...offset, spread: between, dx: g.dx, dy: g.dy, fingers };
        }
        if (fingers > 1 && base.spread > 0) {
          zoom = clampZoom((base.zoom * spread(event)) / base.spread);
        }
        offset = {
          x: clampPan(base.x + g.dx - base.dx, zoom, width),
          y: clampPan(base.y + g.dy - base.dy, zoom, height),
        };
        show();
      },
      onPanResponderRelease: (_event, g) => {
        if (Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8) return;
        const now = Date.now();
        if (now - lastTap < DOUBLE_TAP_MS) {
          zoom = zoom > 1 ? 1 : 2.5;
          offset = { x: 0, y: 0 };
          show();
          lastTap = 0;
        } else {
          lastTap = now;
        }
      },
    });
  });

  return (
    <View {...pan.panHandlers} style={styles.fill}>
      <Animated.View
        style={[styles.fill, { transform: [...move.getTranslateTransform(), { scale }] }]}
      >
        <Image
          source={source}
          style={styles.fill}
          contentFit="contain"
          cachePolicy="memory-disk"
          // Shrunk to the screen's size it would turn soft when zoomed.
          allowDownscaling={false}
        />
      </Animated.View>
    </View>
  );
}

/** The photo on black, full screen. */
export function PhotoViewer({ source, onClose }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={source !== null} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.fill, { backgroundColor: Colors.dark.background }]}>
        {source ? <Zoomable source={source} /> : null}
        <View style={[styles.close, { top: insets.top + Spacing.two }]}>
          <IconButton
            icon="close"
            size={24}
            accessibilityLabel={t('common.back')}
            onPress={onClose}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // A light disc, so the dark icon of either theme stays visible over a photo.
  close: {
    position: 'absolute',
    start: Spacing.three,
    borderRadius: 24,
    backgroundColor: 'rgba(128,128,128,0.6)',
  },
});
