import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { builtinSticker } from '../stickers/catalog';

type Props = { id: string; size: number };

/**
 * The picture of a sticker id. The box keeps its size while loading, so the list does not jump.
 * An id this version of the app does not know shows a placeholder.
 */
export function StickerArt({ id, size }: Props) {
  const theme = useTheme();
  const builtin = builtinSticker(id);
  if (!builtin) {
    return (
      <View
        style={[
          styles.placeholder,
          { width: size, height: size, backgroundColor: theme.surfaceSoft },
        ]}
      >
        <Icon name="sticker-emoji" size={size / 3} color="textSecondary" />
      </View>
    );
  }
  return (
    <Image
      source={builtin.source}
      style={{ width: size, height: size }}
      contentFit="contain"
      cachePolicy="memory-disk"
      recyclingKey={id}
      transition={0}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg },
});
