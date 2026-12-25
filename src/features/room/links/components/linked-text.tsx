import { Linking } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';

import { hrefOf, splitLinks } from '../detect';

export function openLink(link: string) {
  const href = hrefOf(link);
  if (href) void Linking.openURL(href).catch(() => undefined);
}

/**
 * The words of a message, with links that look like links and open on tap. A long press on a
 * link is still a long press on the message.
 */
export function LinkedText({ text, onLongPress }: { text: string; onLongPress?: () => void }) {
  const theme = useTheme();
  return (
    <AppText>
      {splitLinks(text).map((piece, index) =>
        piece.link ? (
          <AppText
            key={index}
            accessibilityRole="link"
            onPress={() => openLink(piece.text)}
            onLongPress={onLongPress}
            style={{ color: theme.seen, textDecorationLine: 'underline' }}
          >
            {piece.text}
          </AppText>
        ) : (
          piece.text
        ),
      )}
    </AppText>
  );
}
