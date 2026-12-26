# The memory forest (V6-2): proposal

**Status: waiting for the owner's OK. Nothing is built.** Picture:
[mockups/memory-forest.png](mockups/memory-forest.png); the first screen can be dragged in
[mockups/memory-forest.html](mockups/memory-forest.html). Memories and years in it are made up.

## What you see

1. **The forest.** A tree for every year, standing at different distances. Drag sideways to turn,
   up or down to walk. Tap a tree to go to it.
2. **A year tree.** A branch for every month, with how many memories it holds. Today glows.
3. **A month branch.** A leaf for each day that has memories; photos and letters hang from it. A day
   with several opens them one after another. Tap to open the memory screen we have now.

Opening Memories lands on this year's tree with today's leaf; one step back is the forest.
No characters.

## How to build it

| Way | Look | Phone | Cost |
| --- | --- | --- | --- |
| **2.5D (recommended)** | Our current painted trees, in layers at different depths | Light | One new drawing package at most |
| Real 3D | Plainer: live 3D trees do not reach today's painted quality without an artist's models | Heavier on battery and older phones | New 3D engine, models, much more work and risk |

2.5D means: you walk into the forest and look left and right, and near things move faster than far
ones. It does **not** let you circle behind a tree. That is the price of keeping the look.

- **Art:** our own renderer (`scripts/memory-tree/tree.html`) draws new pictures with twelve month
  branches, in a few layers (back blossom, wood, front blossom). No outside art, no licences.
- **Movement:** `react-native-gesture-handler` and Reanimated, already in the app.
- **Leaves and petals:** hundreds of moving pieces are too many for ordinary views. Proposed:
  `@shopify/react-native-skia` (Expo 58 pins 2.14.0). It is a native package, so it needs a new
  APK, and it makes the APK bigger (size not checked yet). The first step below proves it is needed
  before it stays.
- **Alive:** petals, fireflies, swaying leaves, day and night sky, a new leaf that grows when added.
  All stop when "reduce motion" is on. Sounds can come later.

## What happens to today's screens

- **Tree:** the year tree replaces it. A year with few memories is still a small young tree, so it
  keeps growing. Its arrows for older memories are no longer needed.
- **Timeline:** stays, as the fast list and the way for screen readers.
- **Add, memory and letter screens:** unchanged.
- **Data and server:** unchanged. The day of each memory is already enough; no migration.

## Steps

1. Test piece on a phone: one year tree with 365 made-up memories, to check speed and look.
2. Year tree and month branches, replacing today's tree.
3. The forest: walk and turn.
4. More life: new-leaf growing, sounds, seasons if wanted.

## Questions for the owner

1. 2.5D as above, or is circling around a tree important enough to pay for real 3D?
2. Does the picture look like your forest? What would you change?
