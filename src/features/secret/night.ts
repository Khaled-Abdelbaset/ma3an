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
  coupleFlap: '#FFD9E4',
};

/** The envelope and its letter. */
export const PAPER = {
  back: '#C9648A',
  pocket: '#F7B9CC',
  fold: '#E98FAE',
  flap: '#F28FB0',
  letter: '#FFF6EA',
  line: '#EBCFC4',
} as const;
