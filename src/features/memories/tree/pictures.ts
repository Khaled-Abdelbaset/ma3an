import type { Stage } from './logic';

/** Our own renders (scripts/render-memory-tree.js); licence rows in assets/LICENSES.md. */
export const TREE_PICTURES: Record<Stage, number> = {
  seed: require('../../../../assets/memories/tree-seed.png'),
  sprout: require('../../../../assets/memories/tree-sprout.png'),
  young: require('../../../../assets/memories/tree-young.png'),
  blooming: require('../../../../assets/memories/tree-blooming.png'),
  grand: require('../../../../assets/memories/tree-grand.png'),
};
