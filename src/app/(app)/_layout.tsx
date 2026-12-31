import { Stack } from 'expo-router';

import { KeyGate } from '@/features/crypto/components/key-gate';
import { BackupGate } from '@/features/backup/components/backup-gate';
import { PermissionsGate } from '@/features/permissions/components/permissions-gate';
import { PushGate } from '@/features/push/components/push-gate';
import { roomScreenLayout } from '@/features/room-lock/components/room-lock-gate';
import { usePresenceLink } from '@/features/room/presence/use-presence-link';
import { useMessageOutbox } from '@/features/room/use-message-outbox';
import { useRoomDelivery } from '@/features/room/use-room-delivery';
import { useRoomFreshness } from '@/features/room/use-room-freshness';
import { useRealtimeBridge } from '@/features/sync/use-realtime-bridge';
import { RemindersGate } from '@/features/reminders/components/reminders-gate';
import { MidnightGate } from '@/features/yearend/components/midnight-gate';
import { WhatsNewGate } from '@/features/whats-new/components/whats-new-gate';

// Without a layout file Expo Router flattens this group's routes into the root stack,
// so the root Stack.Protected guards never match. Screens set their own headers.
export default function GroupLayout() {
  // One Realtime channel for the whole signed-in app, written into the query cache.
  useRealtimeBridge();
  // Delivered ticks for the couple rooms, whichever screen is open.
  useRoomDelivery();
  // Back from the background or from a notification, the open Room screens fetch again.
  useRoomFreshness();
  // "Online" for my partner while the app is in front, and theirs for me.
  usePresenceLink();
  // Messages written without internet go out when it is back.
  useMessageOutbox();
  return (
    <>
      {/* MA3-322: the date lock sits over every Room route. */}
      <Stack screenOptions={{ headerShown: false }} screenLayout={roomScreenLayout} />
      <RemindersGate />
      <PushGate />
      <PermissionsGate />
      <KeyGate />
      {/* PB7: the automatic backup. */}
      <BackupGate />
      {/* The new year's surprise, once, on the first opening after midnight. */}
      <MidnightGate />
      {/* What is new, once after an update. */}
      <WhatsNewGate />
    </>
  );
}
