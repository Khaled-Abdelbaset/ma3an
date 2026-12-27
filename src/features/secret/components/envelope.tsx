import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  width: number;
  /** An opened envelope: the flap is up and the wax seal is broken off. */
  open?: boolean;
  /** Hide the seal when something else draws it (the hold-to-open button). */
  seal?: boolean;
};

/** MA3-11 (MO6): an envelope with a wax seal, drawn in code. Decorative. */
export function Envelope({ width, open = false, seal = true }: Props) {
  const theme = useTheme();
  const height = width * 0.66;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={width} height={height} viewBox="0 0 120 80">
        <Rect
          x="2"
          y="14"
          width="116"
          height="64"
          rx="18"
          fill={theme.surface}
          stroke={theme.couple}
          strokeOpacity="0.3"
          strokeWidth="2"
        />
        <Path
          d="M8 73 L46 46 M112 73 L74 46"
          stroke={theme.couple}
          strokeOpacity="0.3"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <Path
          // Rounded corners and a rounded tip.
          d={
            open
              ? 'M6 22 Q3 18 9 16 L54 3 Q60 1 66 3 L111 16 Q117 18 114 22 Z'
              : 'M6 22 Q3 15 12 15 L108 15 Q117 15 114 22 L68 52 Q60 58 52 52 Z'
          }
          fill={theme.coupleFlap}
          stroke={theme.couple}
          strokeOpacity="0.6"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {seal && !open ? (
          <>
            <Circle cx="60" cy="52" r="13" fill={theme.couple} />
            <Circle cx="60" cy="52" r="8" fill="none" stroke={theme.coupleSoft} strokeWidth="1.5" />
          </>
        ) : null}
      </Svg>
    </View>
  );
}
