import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { deleteForMe, unsend } from '../delete-message';
import { saveEdit } from '../edit-message';
import { setPin } from '../reply/pin';
import { useStars } from '../stars/use-stars';
import type { Message } from '../types';
import { copyMessage } from './copy';
import { actionsFor, canDeleteForEveryone, type Action } from './logic';
import { useSelection } from './use-selection';

/**
 * Everything done to a sent message from the chat (MA3-322): the selection, and what each action
 * of the bar opens or does. Reply is the screen's own, through `onReply`.
 */
export function useMessageActions({
  spaceId,
  userId,
  messages,
  onReply,
}: {
  spaceId: string;
  userId: string;
  messages: Message[];
  /** Starts a reply, or drops it when null. */
  onReply: (messageId: string | null) => void;
}) {
  const client = useQueryClient();
  const { selection, areaRef, rowRef } = useSelection(messages);
  const { message, clear, at } = selection;
  const [deleting, setDeleting] = useState<{ message: Message; everyone: boolean } | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stars = useStars(spaceId);
  const room = { client, userId, spaceId };
  const found = editingId ? messages.find((m) => m.id === editingId) : undefined;

  const reply = useCallback(
    (messageId: string) => {
      clear();
      setEditingId(null);
      onReply(messageId);
    },
    [clear, onReply],
  );

  function run(action: Action) {
    if (!message) return;
    clear();
    switch (action) {
      case 'reply':
        reply(message.id);
        break;
      case 'copy':
        void copyMessage(message.body ?? '').then(setError);
        break;
      case 'edit':
        onReply(null);
        setEditingId(message.id);
        break;
      case 'info':
        setInfoId(message.id);
        break;
      case 'star':
        void stars.setStar(message, !stars.ids.has(message.id)).then(setError);
        break;
      case 'pin':
        void setPin(room, message, message.pinned_at === null).then(setError);
        break;
      case 'delete':
        setDeleting({ message, everyone: canDeleteForEveryone(message, userId, Date.now()) });
        break;
    }
  }

  const stopEditing = useCallback(() => setEditingId(null), []);
  const editing = found && !found.deleted_at ? found : undefined;

  return {
    areaRef,
    rowRef,
    selection,
    actions: message ? actionsFor(message, userId, at) : [],
    /** The ids I starred, for the marks in the chat and the bar's wording. */
    starredIds: stars.ids,
    run,
    reply,
    editing,
    stopEditing,
    saveEdit: (text: string) =>
      editing ? saveEdit(room, editing.id, text) : Promise.resolve(null),
    info: (infoId && messages.find((m) => m.id === infoId && !m.deleted_at)) || null,
    closeInfo: () => setInfoId(null),
    deleting,
    closeDelete: () => setDeleting(null),
    deleteForEveryone: () => {
      if (!deleting) return;
      setDeleting(null);
      void unsend(room, deleting.message).then(setError);
    },
    deleteForMe: () => {
      if (!deleting) return;
      setDeleting(null);
      void deleteForMe(room, deleting.message.id).then(setError);
    },
    error,
    clearError: () => setError(null),
  };
}
