import { Image, View } from 'react-native';

import { ENVELOPE_ART, bodyHeight, flapRoom, frameStyle } from './envelope-art';

type Props = {
  width: number;
  /** An opened envelope: the flap is up, the seal is gone and the letter shows. */
  open?: boolean;
  /** Keep the lifted flap's room even while closed, so opening does not move anything. */
  roomAbove?: boolean;
};

/** MA3-11 (MO6): the app's envelope with its wax seal (V10-17). Decorative. */
export function Envelope({ width, open = false, roomAbove = open }: Props) {
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width, height: bodyHeight(width), marginTop: roomAbove ? flapRoom(width) : 0 }}
    >
      <Image
        source={open ? ENVELOPE_ART.open : ENVELOPE_ART.closed}
        style={frameStyle(width)}
        fadeDuration={0}
      />
    </View>
  );
}
