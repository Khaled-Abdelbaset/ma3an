import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { newClientId } from '@/features/room/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';

import { SecretContext, type SecretActions } from '../context';
import { useEnvelopes } from '../use-envelopes';
import { SecretComposer } from './secret-composer';
import { SecretReader } from './secret-reader';

type Props = {
  spaceId: string;
  children: ReactNode;
};

/**
 * MA3-11: everything secret messages add to the chat screen: the envelopes' state for the
 * bubbles, the reader over the screen and the sheet to write one.
 */
export function SecretLayer({ spaceId, children }: Props) {
  const { partnerName } = useCoupleRoom(spaceId);
  const [composing, setComposing] = useState(false);
  const envelopes = useEnvelopes(spaceId);
  const [reading, setReading] = useState<{
    messageId: string;
    seconds: number | null;
    openId: string;
  } | null>(null);
  // Open requests whose text never reached the screen. Memory only.
  const openIds = useRef(new Map<string, string>());

  const [unshown, setUnshown] = useState<ReadonlySet<string>>(new Set());

  const open = useCallback((messageId: string, seconds: number | null) => {
    Keyboard.dismiss();
    const openId = openIds.current.get(messageId) ?? newClientId();
    openIds.current.set(messageId, openId);
    setUnshown(new Set(openIds.current.keys()));
    setReading({ messageId, seconds, openId });
  }, []);

  const messageId = reading?.messageId;
  const shown = useCallback(() => {
    if (!messageId) return;
    openIds.current.delete(messageId);
    setUnshown(new Set(openIds.current.keys()));
  }, [messageId]);
  const close = useCallback(() => setReading(null), []);

  const actions = useMemo<SecretActions>(
    () => ({
      envelopeOf: (id) => envelopes.get(id),
      isUnshown: (id) => unshown.has(id),
      open,
      compose: () => setComposing(true),
    }),
    [envelopes, unshown, open],
  );

  return (
    <SecretContext.Provider value={actions}>
      <View style={styles.flex}>
        {/* Hidden from screen readers while a secret covers it. */}
        <View
          style={styles.flex}
          importantForAccessibility={reading ? 'no-hide-descendants' : 'auto'}
        >
          {children}
        </View>
        {reading ? (
          <SecretReader
            key={reading.messageId}
            messageId={reading.messageId}
            seconds={reading.seconds}
            openId={reading.openId}
            partnerName={partnerName}
            onShown={shown}
            onClose={close}
          />
        ) : null}
      </View>
      <SecretComposer
        spaceId={spaceId}
        visible={composing}
        partnerName={partnerName}
        onClose={() => setComposing(false)}
      />
    </SecretContext.Provider>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
