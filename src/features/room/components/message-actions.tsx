import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Dialog, type DialogAction } from '@/components/ui';
import { useSession } from '@/features/auth/session-provider';
import { ReactionPicker } from '@/features/reactions/components/reaction-picker';
import type { TargetReactions } from '@/features/reactions/logic';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { canUnsend, findMessage } from '../delete-logic';
import { deleteForMe, unsend } from '../delete-message';
import { canPin } from '../reply/logic';
import { setPin } from '../reply/pin';
import type { History, Message } from '../types';

type Props = {
  spaceId: string;
  /** The long-pressed message, or null when closed. */
  messageId: string | null;
  onClose: () => void;
  /** What the chosen message carries, and picking an emoji on it (MA3-10). */
  reactions: TargetReactions;
  onReact: (emoji: string) => void;
  /** Starts a reply to the chosen message (MA3-11). */
  onReply: (messageId: string) => void;
};

/**
 * MA3-180: what can be done with one message: react (my partner's, MA3-10), reply, pin, copy, unsend for everyone (mine, for 15 minutes),
 * delete for me. The dialog is also the confirmation, and it reports a failure.
 */
export function MessageActions({
  spaceId,
  messageId,
  onClose,
  reactions,
  onReact,
  onReply,
}: Props) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const [error, setError] = useState<string | null>(null);
  // Read when the dialog opens: what is offered must not change under the finger.
  const [opened, setOpened] = useState<{ message: Message; unsendable: boolean } | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  if (messageId !== openedId) {
    setOpenedId(messageId);
    const found = messageId
      ? findMessage(
          client.getQueryData<History>(queryKeys.roomMessages(userId, spaceId)),
          messageId,
        )
      : undefined;
    // eslint-disable-next-line react-hooks/purity -- the time of opening is what is wanted
    setOpened(found ? { message: found, unsendable: canUnsend(found, userId, Date.now()) } : null);
  }

  const room = { client, userId, spaceId };

  function run(action: () => Promise<string | null>) {
    onClose();
    void action().then(setError);
  }

  async function copy(text: string) {
    onClose();
    try {
      // expo-clipboard is a native module: absent in a build made before it was added.
      const Clipboard = await import('expo-clipboard');
      await Clipboard.setStringAsync(text);
    } catch {
      setError(t('room.err.copyFailed'));
    }
  }

  const actions: DialogAction[] = [];
  if (opened) {
    const { message, unsendable } = opened;
    const body = message.deleted_at ? null : message.body;
    if (!message.deleted_at) {
      actions.push({
        label: t('reply.action'),
        onPress: () => {
          onClose();
          onReply(message.id);
        },
      });
    }
    if (canPin(message)) {
      const pinned = message.pinned_at !== null;
      actions.push({
        label: t(pinned ? 'reply.unpin' : 'reply.pin'),
        variant: 'ghost',
        onPress: () => run(() => setPin(room, message, !pinned)),
      });
    }
    if (body) {
      actions.push({ label: t('room.copy'), variant: 'ghost', onPress: () => void copy(body) });
    }
    if (unsendable) {
      actions.push({
        label: t('room.unsend'),
        variant: 'danger',
        onPress: () => run(() => unsend(room, message)),
      });
    }
    actions.push({
      label: t('room.deleteForMe'),
      variant: unsendable ? 'ghost' : 'danger',
      onPress: () => run(() => deleteForMe(room, message.id)),
    });
    actions.push({ label: t('common.cancel'), variant: 'ghost', onPress: onClose });
  }

  return (
    <>
      <Dialog
        visible={messageId !== null && opened !== null}
        title={t('room.actionsTitle')}
        message={t('room.deleteHint')}
        actions={actions}
        onDismiss={onClose}
      >
        {opened && opened.message.sender_id !== userId && !opened.message.deleted_at ? (
          <ReactionPicker
            mine={reactions.mine}
            onPick={(emoji) => {
              onClose();
              onReact(emoji);
            }}
          />
        ) : null}
      </Dialog>
      <Dialog
        visible={error !== null}
        title={t('room.actionFailed')}
        message={error ?? undefined}
        actions={[{ label: t('room.ok'), onPress: () => setError(null) }]}
        onDismiss={() => setError(null)}
      />
    </>
  );
}
