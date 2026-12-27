/**
 * Where a drawer goes. Under the message bar, so that the sticker panel and the keyboard change
 * places without the bar falling and jumping back. Pure, so it can be tested.
 */
export type PanelInput = {
  /** The panel is asked for. */
  open: boolean;
  keyboardOpen: boolean;
  /** The panel was closed by tapping the words: the keyboard is on its way. */
  keyboardComing: boolean;
  /** The keyboard is up for a field inside the panel, so the panel stays. */
  typing?: boolean;
};

export type PanelMove =
  /** Stay as it is until the keyboard has arrived or left. */
  | 'keep'
  /** The panel's height. */
  | 'panel'
  /** No panel: only what the screen needs at the bottom. */
  | 'rest';

export function panelMove({ open, keyboardOpen, keyboardComing, typing }: PanelInput): PanelMove {
  if (open) return keyboardOpen && !typing ? 'keep' : 'panel';
  return keyboardComing && !keyboardOpen ? 'keep' : 'rest';
}

/**
 * Whether the move is animated. Not when trading places with the keyboard: it has just covered
 * or uncovered the same space, so sliding would be a second movement.
 */
export function panelSlides(keyboardOpen: boolean, fromKeyboard: boolean): boolean {
  return !keyboardOpen && !fromKeyboard;
}
