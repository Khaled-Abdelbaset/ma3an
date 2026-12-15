import { Stack } from 'expo-router';

import { PushGate } from '@/features/push/components/push-gate';
import { RemindersGate } from '@/features/reminders/components/reminders-gate';

// Without a layout file Expo Router flattens this group's routes into the root stack,
// so the root Stack.Protected guards never match. Screens set their own headers.
export default function GroupLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <RemindersGate />
      <PushGate />
    </>
  );
}
