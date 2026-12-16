import type { ThemeColors } from '@/constants/theme';
import type { SpaceType } from '@/features/spaces/types';

export type SpaceAccent = {
  /** Strong color: icons, rings, small marks. AA on `surface` and `background`. */
  main: string;
  /** Tinted fill for tiles, rows and chips of this type. */
  soft: string;
  /** Text on `soft`. */
  text: string;
};

/**
 * The accent of a space type: couple rose, group gold, personal blue. Accents mark which kind
 * of space it is (or that both finished); they never replace teal as the check color.
 */
export function spaceAccent(type: SpaceType, colors: ThemeColors): SpaceAccent {
  switch (type) {
    case 'couple':
      return { main: colors.couple, soft: colors.coupleSoft, text: colors.coupleText };
    case 'group':
      return { main: colors.group, soft: colors.groupSoft, text: colors.group };
    case 'personal':
      return { main: colors.personal, soft: colors.personalSoft, text: colors.personal };
  }
}
