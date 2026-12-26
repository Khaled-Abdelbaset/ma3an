import { useLocalSearchParams } from 'expo-router';

import { ThemePickerScreen } from '@/features/room/theme/theme-picker-screen';

/** V6-6: the chat's theme, shared by both. Behind the date lock like every `room*` route. */
export default function RoomThemeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ThemePickerScreen spaceId={id} />;
}
