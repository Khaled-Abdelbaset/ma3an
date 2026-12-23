import { Stack } from 'expo-router';

import { PushGate } from '@/features/push/components/push-gate';
import { useRoomDelivery } from '@/features/room/use-room-delivery';
import { useRealtimeBridge } from '@/features/sync/use-realtime-bridge';
import { RemindersGate } from '@/features/reminders/components/reminders-gate';

// Without a layout file Expo Router flattens this group's routes into the root stack,
// so the root Stack.Protected guards never match. Screens set their own headers.
export default function GroupLayout() {
  // One Realtime channel for the whole signed-in app, written into the query cache.
  useRealtimeBridge();
  // Delivered ticks for the couple rooms, whichever screen is open.
  useRoomDelivery();
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <RemindersGate />
      <PushGate />
    </>
  );
}
