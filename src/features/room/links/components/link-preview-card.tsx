import { Image } from 'expo-image';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { Spacing } from '@/constants/theme';

import { hostOf, hrefOf } from '../detect';
import { readPreview } from '../preview';
import { openLink } from './linked-text';

const WIDTH = 240;

/**
 * The card of a message's link: picture, title, description and site, straight on the bubble.
 * Everything shown came with the message, so drawing it contacts no website.
 */
export function LinkPreviewCard({
  preview,
  text,
  onLongPress,
}: {
  /** As stored, unchecked. */
  preview: unknown;
  /** The words of the message. */
  text: string | null;
  onLongPress?: () => void;
}) {
  const card = readPreview(preview, text);
  if (!card) return null;
  const host = hostOf(hrefOf(card.url) ?? '');
  // The real address stays visible beside whatever name the page gives itself.
  const site = card.site && card.site !== host ? `${card.site} · ${host}` : host;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${card.title}. ${site}`}
      onPress={() => openLink(card.url)}
      onLongPress={onLongPress}
      style={styles.card}
    >
      {card.image && card.width && card.height ? (
        <Image
          source={{ uri: `data:image/jpeg;base64,${card.image}` }}
          // Very tall or very wide pictures are cropped, so a card stays a card.
          style={[
            styles.picture,
            { aspectRatio: Math.min(2, Math.max(1, card.width / card.height)) },
          ]}
          contentFit="cover"
        />
      ) : null}
      <AppText variant="label" numberOfLines={2}>
        {card.title}
      </AppText>
      {card.description ? (
        <AppText variant="caption" color="textSecondary" numberOfLines={2}>
          {card.description}
        </AppText>
      ) : null}
      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
        {site}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: WIDTH, maxWidth: '100%', gap: Spacing.half, paddingBottom: Spacing.one },
  picture: { width: '100%', borderRadius: SOFT_RADIUS - Spacing.two },
});
