import { createContext, useContext } from 'react';

import { Radius, Spacing } from '@/constants/theme';

/**
 * MA3-322: the soft, lovely look (no hard borders, very round shapes, gentle fills), in two
 * colourings. 'rose' is the Room's. 'teal' is everywhere else (Tasks, settings, sign-in): the same
 * shapes, the app's own teal, and plain rows instead of boxes. `null` turns it off (the secret
 * screens, which have their own look).
 */
export type SoftTone = 'rose' | 'teal';

export const SoftContext = createContext<SoftTone | null>('teal');

/** The soft shapes, in either colouring. */
export const useSoft = () => useContext(SoftContext) !== null;

export const useSoftTone = () => useContext(SoftContext);

/** Inside a `WarmScreen`: cards and rows take the warm see-through fill. */
export const WarmContext = createContext(false);

/** The corner of a soft card or panel. */
export const SOFT_RADIUS = Radius.xl + Spacing.one;
