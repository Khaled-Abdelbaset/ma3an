import type { treeAr } from './tree.ar';
import type { MessageValue } from './types';

export const treeEn: Record<keyof typeof treeAr, MessageValue> = {
  'memories.tree.button': 'Memories',
  'memories.tree.title': 'Our Tree',
  'memories.tree.stage.seed': 'A seed',
  'memories.tree.stage.sprout': 'A little sprout',
  'memories.tree.stage.young': 'Young tree',
  'memories.tree.stage.blooming': 'In bloom',
  'memories.tree.stage.grand': 'Grand tree',
  'memories.tree.resting': 'resting',
  'memories.tree.count': { one: '{count} memory together', other: '{count} memories together' },
  'memories.tree.empty': 'Waiting for your first memory',
  'memories.tree.left.sprout': { one: '{count} to sprout', other: '{count} to sprout' },
  'memories.tree.left.young': { one: '{count} to a young tree', other: '{count} to a young tree' },
  'memories.tree.left.blooming': { one: '{count} to bloom', other: '{count} to bloom' },
  'memories.tree.left.grand': { one: '{count} to a grand tree', other: '{count} to a grand tree' },
  'memories.tree.label': 'Your memory tree',
  'memories.tree.open.photo': 'Photo memory: {title}, {date}',
  'memories.tree.open.note': 'Memory: {title}, {date}',
  'memories.tree.open.heart': 'Anniversary: {title}, {date}',
  'memories.tree.open.bud': 'A plan: {title}, {date}',
  'memories.tree.open.letter': 'Letter: {title}, {date}',
  'memories.tree.open.envelope': 'Sealed letter, opens on {date}',
  'memories.tree.onThisDay': {
    one: 'On this day, a year ago',
    other: 'On this day, {count} years ago',
  },
  'memories.tree.add': 'Add a memory',
  'memories.tree.timeline': 'Timeline',
  'memories.tree.writeLetter': 'Write a letter',
  'memories.tree.needPartner': 'You grow it together. Adding opens once your partner joins.',
};
