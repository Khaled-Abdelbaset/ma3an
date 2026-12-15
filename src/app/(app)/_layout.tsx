import { Stack } from 'expo-router';

// Without a layout file Expo Router flattens this group's routes into the root stack,
// so the root Stack.Protected guards never match. Screens set their own headers.
export default function GroupLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
