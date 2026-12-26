import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText, Button } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { BOARD, hsvToHex } from '../palette';

const SHADE_HEIGHT = 140;
const HUE_HEIGHT = 48;
const THUMB = 11;
const HUES = [0, 60, 120, 180, 240, 300, 360];

/** A surface that reports where the finger is, from 0 to 1 each way. */
function Pad({
  height,
  label,
  onPick,
  children,
}: {
  height: number;
  label: string;
  onPick: (x: number, y: number) => void;
  children: (width: number) => ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const origin = useRef({ x: 0, y: 0, pageX: 0, pageY: 0 });
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const pick = (x: number, y: number) => width > 0 && onPick(clamp(x / width), clamp(y / height));

  return (
    <View
      accessible
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e: GestureResponderEvent) => {
        const { locationX, locationY, pageX, pageY } = e.nativeEvent;
        origin.current = { x: locationX, y: locationY, pageX, pageY };
        pick(locationX, locationY);
      }}
      onResponderMove={(e) => {
        const o = origin.current;
        pick(o.x + e.nativeEvent.pageX - o.pageX, o.y + e.nativeEvent.pageY - o.pageY);
      }}
      style={[styles.pad, { height }]}
    >
      <View pointerEvents="none">
        <Svg width={width} height={height}>
          {children(width)}
        </Svg>
      </View>
    </View>
  );
}

/** Any colour: a hue strip, and a square of its shades. */
export function ColorPicker({
  onUse,
  hexColor = BOARD.muted,
}: {
  onUse: (hex: string) => void;
  /** The colour of the code beside the preview, away from the dark board. */
  hexColor?: string;
}) {
  const { t } = useTranslation();
  const [hue, setHue] = useState(340);
  const [shade, setShade] = useState({ s: 0.6, v: 1 });
  const hex = hsvToHex(hue, shade.s, shade.v);

  return (
    <View style={styles.picker}>
      <Pad
        height={SHADE_HEIGHT}
        label={t('board.shade')}
        onPick={(x, y) => setShade({ s: x, v: 1 - y })}
      >
        {(width) => (
          <>
            <Defs>
              <LinearGradient id="white" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="black" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                <Stop offset="1" stopColor="#000000" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={SHADE_HEIGHT} fill={hsvToHex(hue, 1, 1)} />
            <Rect width={width} height={SHADE_HEIGHT} fill="url(#white)" />
            <Rect width={width} height={SHADE_HEIGHT} fill="url(#black)" />
            <Circle
              cx={shade.s * width}
              cy={(1 - shade.v) * SHADE_HEIGHT}
              r={THUMB}
              fill={hex}
              stroke="#FFFFFF"
              strokeWidth={3}
            />
          </>
        )}
      </Pad>
      <Pad height={HUE_HEIGHT} label={t('board.hue')} onPick={(x) => setHue(x * 360)}>
        {(width) => (
          <>
            <Defs>
              <LinearGradient id="hues" x1="0" y1="0" x2="1" y2="0">
                {HUES.map((h) => (
                  <Stop key={h} offset={String(h / 360)} stopColor={hsvToHex(h % 360, 1, 1)} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect y={14} width={width} height={20} rx={10} fill="url(#hues)" />
            <Circle
              cx={(hue / 360) * width}
              cy={HUE_HEIGHT / 2}
              r={THUMB}
              fill={hsvToHex(hue, 1, 1)}
              stroke="#FFFFFF"
              strokeWidth={3}
            />
          </>
        )}
      </Pad>
      <View style={styles.use}>
        <View
          accessible
          accessibilityLabel={hex}
          style={[styles.preview, { backgroundColor: hex }]}
        />
        <AppText variant="label" style={[styles.hex, { color: hexColor }]}>
          {hex}
        </AppText>
        <Button title={t('board.useColor')} variant="secondary" onPress={() => onUse(hex)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: Spacing.two },
  pad: { borderRadius: Radius.sm, overflow: 'hidden' },
  use: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  preview: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: BOARD.line,
  },
  hex: { flex: 1 },
});
