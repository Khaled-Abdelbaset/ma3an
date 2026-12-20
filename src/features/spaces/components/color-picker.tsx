import { useEffect, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import { clamp, hexToHsv, hsvToHex, type Hsv } from '../color';

const STEPS = 36;
const STRIP_HEIGHT = 36;
const THUMB = 32;

/** What a drag needs between touch events. A class, so React never sees it change. */
class DragState {
  private width = 1;
  private origin = 0;
  constructor(private change: (value: number) => void) {}
  setHandler(change: (value: number) => void) {
    this.change = change;
  }
  setWidth(width: number) {
    this.width = Math.max(1, width);
  }
  begin(x: number) {
    this.origin = x;
    this.change(clamp(x / this.width, 0, 1));
  }
  move(dx: number) {
    this.change(clamp((this.origin + dx) / this.width, 0, 1));
  }
}

/** One draggable colour strip. `colorAt(0..1)` paints it; `value` (0..1) places the thumb. */
function Strip({
  label,
  value,
  colorAt,
  onChange,
}: {
  label: string;
  value: number;
  colorAt: (position: number) => string;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  const [drag] = useState(() => new DragState(onChange));
  useEffect(() => drag.setHandler(onChange));
  const [shownWidth, setShownWidth] = useState(0);
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // The picker sits in a scroll view: keep the drag once it has begun.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        drag.begin(e.nativeEvent.locationX);
      },
      onPanResponderMove: (_e, g) => {
        drag.move(g.dx);
      },
    }),
  );

  return (
    <View
      {...responder.panHandlers}
      onLayout={(e) => {
        drag.setWidth(e.nativeEvent.layout.width);
        setShownWidth(e.nativeEvent.layout.width);
      }}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1), 0, 1))
      }
      style={[styles.strip, { borderColor: theme.border }]}
    >
      {/* Segments instead of a gradient: no native module, so it works in every dev build. */}
      <View style={styles.segments} pointerEvents="none">
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} style={[styles.segment, { backgroundColor: colorAt(i / (STEPS - 1)) }]} />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: value * shownWidth - THUMB / 2,
            borderColor: theme.text,
            backgroundColor: colorAt(value),
          },
        ]}
      />
    </View>
  );
}

/**
 * F17: pick any colour with three sliders (hue, softness, brightness). Pure JavaScript (views and
 * a pan responder), so it needs no native module. The strips stay left-to-right in Arabic too:
 * a hue strip must not mirror. `onChange` fires while dragging with a `#RRGGBB` string.
 */
export function ColorPicker({
  color,
  onChange,
}: {
  /** The colour to start from. */
  color: string;
  onChange: (hex: string) => void;
}) {
  const { t } = useTranslation();
  const [hsv, setHsv] = useState<Hsv>(() => {
    const start = hexToHsv(color);
    // A grey has no hue: start from a visible one so the strips are not all grey.
    return start.s === 0 ? { ...start, s: 0.5, v: Math.max(start.v, 0.6) } : start;
  });

  function update(next: Hsv) {
    setHsv(next);
    onChange(hsvToHex(next));
  }

  return (
    <View style={styles.box} accessibilityLabel={t('appearance.pickerLabel')}>
      <Strip
        label={t('appearance.pickerHue')}
        value={hsv.h / 360}
        colorAt={(p) => hsvToHex({ h: p * 360, s: 1, v: 1 })}
        onChange={(p) => update({ ...hsv, h: p * 360 })}
      />
      <Strip
        label={t('appearance.pickerSoftness')}
        value={hsv.s}
        colorAt={(p) => hsvToHex({ h: hsv.h, s: p, v: hsv.v })}
        onChange={(p) => update({ ...hsv, s: p })}
      />
      <Strip
        label={t('appearance.pickerBrightness')}
        value={hsv.v}
        colorAt={(p) => hsvToHex({ h: hsv.h, s: hsv.s, v: p })}
        onChange={(p) => update({ ...hsv, v: p })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // `direction: 'ltr'` keeps the strips and the touch maths the same in Arabic.
  box: { gap: 20, direction: 'ltr' },
  strip: {
    height: STRIP_HEIGHT,
    borderRadius: STRIP_HEIGHT / 2,
    borderWidth: 1,
    justifyContent: 'center',
  },
  segments: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    borderRadius: STRIP_HEIGHT / 2,
    overflow: 'hidden',
  },
  segment: { flex: 1 },
  thumb: {
    position: 'absolute',
    top: (STRIP_HEIGHT - THUMB) / 2 - 1,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 3,
  },
});
