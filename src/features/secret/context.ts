import { createContext } from 'react';

import type { EnvelopeRow } from './api';

export type SecretActions = {
  envelopeOf: (messageId: string) => EnvelopeRow | undefined;
  /** This app asked to open it and the text never reached the screen. */
  isUnshown: (messageId: string) => boolean;
  open: (messageId: string, seconds: number | null) => void;
  /** Opens the sheet that writes a new one. */
  compose: () => void;
};

/** Null outside the Room's chat: the bubbles then only show their envelopes. */
export const SecretContext = createContext<SecretActions | null>(null);
