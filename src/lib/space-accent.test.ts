import { Colors } from '@/constants/theme';

import { meetsAA } from './contrast';
import { spaceAccent } from './space-accent';

describe('spaceAccent', () => {
  it('maps each type to its own accent', () => {
    expect(spaceAccent('couple', Colors.light).main).toBe(Colors.light.couple);
    expect(spaceAccent('group', Colors.light).main).toBe(Colors.light.group);
    expect(spaceAccent('personal', Colors.light).main).toBe(Colors.light.personal);
  });

  it('text on the soft tint passes AA in both modes', () => {
    for (const colors of [Colors.light, Colors.dark]) {
      for (const type of ['couple', 'group', 'personal'] as const) {
        const a = spaceAccent(type, colors);
        expect(meetsAA(a.text, a.soft)).toBe(true);
        expect(meetsAA(a.main, colors.surface)).toBe(true);
      }
    }
  });
});
