import { panelMove, panelSlides } from './panel-motion';

const still = { keyboardOpen: false, keyboardComing: false };

describe('the panel under the message bar', () => {
  it('opens and closes', () => {
    expect(panelMove({ ...still, open: true })).toBe('panel');
    expect(panelMove({ ...still, open: false })).toBe('rest');
    expect(panelSlides(false, false)).toBe(true);
  });

  it('waits for the keyboard to leave before it shows', () => {
    expect(panelMove({ ...still, open: true, keyboardOpen: true })).toBe('keep');
    expect(panelSlides(false, true)).toBe(false);
  });

  it('holds its place until the keyboard it gives way to arrives', () => {
    expect(panelMove({ ...still, open: false, keyboardComing: true })).toBe('keep');
    expect(panelMove({ open: false, keyboardOpen: true, keyboardComing: true })).toBe('rest');
    expect(panelSlides(true, false)).toBe(false);
  });
});
