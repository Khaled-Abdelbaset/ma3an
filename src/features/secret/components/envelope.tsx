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
          rx="8"
          fill={theme.surface}
          stroke={theme.couple}
          strokeWidth="2"
        />
        <Path d="M4 76 L46 46 M116 76 L74 46" stroke={theme.couple} strokeWidth="2" fill="none" />
        <Path
          d={open ? 'M4 18 L60 2 L116 18' : 'M4 18 L60 56 L116 18'}
          fill={theme.coupleSoft}
          stroke={theme.couple}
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
