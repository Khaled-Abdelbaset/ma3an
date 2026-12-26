import type { treeAr } from './tree.ar';
import type { MessageValue } from './types';

export const treeEn: Record<keyof typeof treeAr, MessageValue> = {
  'memories.tree.button': 'Memories',
  'memories.tree.title': 'Our Tree',
  'memories.tree.count': { one: '{count} memory together', other: '{count} memories together' },
  'memories.tree.empty': 'Waiting for your first memory',
  'memories.tree.add': 'Add a memory',
  'memories.tree.timeline': 'Timeline',
  'memories.tree.writeLetter': 'Write a letter',
  'memories.tree.needPartner': 'You grow it together. Adding opens once your partner joins.',
  'memories.forest.title': 'Our forest',
  'memories.forest.year': 'Our tree {year}',
  'memories.forest.forest': 'Forest',
  'memories.forest.hint.forest': 'Drag to walk and turn. Tap a tree.',
  'memories.forest.hint.tree': 'Drag to go round the tree. Tap a month.',
  'memories.forest.hint.month': 'Drag to turn and climb. Tap a leaf.',
  'memories.forest.soundOn': 'Turn forest sounds on',
  'memories.forest.soundOff': 'Turn forest sounds off',
  'memories.forest.emptyMonth': 'No memories in this month yet',
};
