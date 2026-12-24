import { createContext, useContext } from 'react';

import { Radius, Spacing } from '@/constants/theme';

/**
 * MA3-322: the soft, lovely look (no hard borders, very round shapes, gentle fills). The Room's
 * screens turn it on for the shared controls inside them; the rest of the app can follow later by
 * turning it on at the root.
 */
export const SoftContext = createContext(false);

export const useSoft = () => useContext(SoftContext);

/** The corner of a soft card or panel. */
export const SOFT_RADIUS = Radius.xl + Spacing.one;
