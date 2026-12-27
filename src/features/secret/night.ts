import { Colors, type ThemeColors } from '@/constants/theme';
import { BOARD } from '@/features/room/board/palette';

/** The opening looks the same in the light and the dark theme: the Room's night, everywhere. */
export const NIGHT: ThemeColors = {
  ...Colors.dark,
  text: BOARD.text,
  textSecondary: BOARD.muted,
  background: BOARD.background,
  surface: BOARD.background,
  surfaceSoft: BOARD.panel,
  border: BOARD.line,
  primary: BOARD.accent,
  onPrimary: BOARD.onAccent,
  primarySoft: BOARD.selected,
  primaryText: BOARD.text,
  couple: BOARD.accent,
  coupleSoft: '#FFD9E4',
  coupleText: BOARD.accent,
};
