# The memory forest (V6-2)

Owner, 2026-12-26 (voice): a forest, a tree for every year, month branches, memories as leaves or
papers; walk and turn around it like a game; no characters for now; as good looking as the old tree
art. Then: stop sketching and build it. The first idea picture is
[mockups/memory-forest.png](mockups/memory-forest.png).

## What was built

1. **A year tree** (what opens): two twined trunks, twelve branches like the hours of a clock.
   Drag sideways to go all the way round it, up or down to come nearer. Tap a month.
2. **A month bough:** a twig for every day with memories, the first day lowest. Drag to turn and
   climb. Tap a leaf to open the memory; the row of cards below holds all of the month too.
3. **The forest:** every year with a memory, along a path. Drag to walk and turn. Tap a tree.

## The choice made

Neither of the two first proposed. The trees are **real places in three dimensions**, so the eye
can walk all round them, but each blossom is a flat painted piece that faces the eye. That keeps
the painted look, needs no 3D engine and no bought models, and costs one native package
(`@shopify/react-native-skia`). It is not a textured 3D model: close up, blossom is visibly
painted pieces.

## Not yet known

- Speed on a real phone: a grown tree is a few thousand pieces, redrawn while a finger moves.
  Nothing has been tried on a phone. If it is slow, draw fewer and larger pieces (`detail`).
- How much larger the APK is.

## A tree that looks real (V10-14, V10-15)

- Each blossom piece is now a whole sprig (flowers, buds, young leaves, stalks), lit from the upper
  left, so it is only tilted a little, never spun.
- Wood is tapered and wears a bark picture; each branch has small twigs of its own. The meadow is a
  picture laid flat in perspective, with a soft shade under each trunk and far woods on the horizon.
- Every memory hangs below a point of the wood on its own stalk.
- All of it is still painted by our own code (`scripts/memory-forest/sprites.html`), as three WebP
  pictures of about 210 KB together. `node scripts/memory-forest/preview.js <folder>` draws the forest
  with the app's painter without a phone.

## The sky keeps the phone's time (V10-16)

Not the light or dark theme: sunrise, a morning sky, the sun high at midday, sunset, then the moon.
Sunrise is taken as 6:00 and sunset as 18:30 all year, since the app does not know where the phone
is. The title, the top buttons and the status bar turn light or dark with the sky, and the night or
day sound follows it too.

## Added after (V6-14)

- **Seasons:** each branch and bough wears its month's season, so going round the year tree walks
  through the seasons. What falls through the air follows today's month.
- **A new memory** grows on its branch with a small light and a sound, once, when you come back.
- **Pinch** to come nearer or go back.
- **Sounds:** our own (`scripts/make-sounds.js`): night or day air and a chime. Quiet, with a mute
  button that is remembered, silent when the ringer is off, and mixed with music already playing.
- With reduced motion nothing moves or grows.
