# Motion and haptics foundation (MA3-166, X3)

Shared building blocks for every animation story. Spec: `docs/DESIGN_AND_ANIMATIONS.md` § 1. Code: `src/lib/motion/`. Import from `@/lib/motion`.

## Tokens

| Token | Value |
| --- | --- |
| `motion.fast / base / slow / celebrate` | 150 / 250 / 450 / 1600 ms (celebrate stays between 1.2 and 2 s) |
| `spring.soft` | damping 18, stiffness 180 (bubbles, cards) |
| `spring.bouncy` | damping 10, stiffness 220 (stickers, reactions, checkmarks) |
| `easing.standard / enter / exit / linear` | bezier control points; `easingFor('enter')` gives an `Easing` function |
| `MAX_PARTICLES` | 60 |

`Motion` in `src/constants/theme.ts` (120 / 200 / 350 ms) is the older set still used by existing screens. Do not mix them in one effect; new work uses `motion`. Migrating the old screens is a separate story.

## Haptics

```ts
import { haptic } from '@/lib/motion';

haptic.tap(); // light impact: any button, misbaha tap
haptic.success(); // success notification: habit done, message sent
haptic.heavy(); // heavy impact: every 33 on the misbaha, nudge received
haptic.warning(); // warning notification
```

- `expo-haptics` is `require`d lazily on first use. If the build does not have it (the old dev build), or a call fails, the facade vibrates with `Vibration` using the patterns in `haptic-patterns.ts` (the misbaha's original ones: tap 12 ms, heavy 70 ms, success `[0,120,80,220]`).
- It never throws and nothing needs awaiting.
- Haptics ignore the phone's "reduce motion" (vibration is not motion). They stop only when the person turns **Haptic feedback** off.

## Sounds

```ts
import { sound } from '@/lib/motion';

sound.play('pop'); // a name from src/lib/assetRegistry.ts with kind 'sound'
```

Off by default. `expo-audio` is required lazily; an unknown name, a missing module or the switch being off all mean silence. One player per sound is cached and rewound, so a rapid repeat restarts the clip. The registry is empty today (see `docs/ASSETS.md`); add a sound there with its `LICENSES.md` row before playing it.

## The user setting

Profile > Appearance has two switches (`MotionSwitch`): **Haptic feedback** (on by default) and **UI sounds** (off by default). They are stored in AsyncStorage under `ma3an.motion` as JSON, same idea as the theme switch, and apply at once. In code: `useMotionPreferences()` (`{ haptics, sounds, setHaptics, setSounds }`), or `getMotionPreferences()` outside React. The saved value is read the first time anything asks, so no provider is needed.

## Reduced motion

`useMotion()` returns `{ reduced, policy, duration }`.

- `policy.transforms` false: no scale, slide or spring. `policy.loops` false: no pulse or shimmer. `policy.maxParticles` 0: no particles.
- `duration(ms)` gives `ms`, or at most 100 ms when reduced. State changes become a short fade.
- Haptics are unchanged (see above).

## Hooks and helpers

```tsx
const press = usePressScale(0.96);
<Pressable onPressIn={press.onPressIn} onPressOut={press.onPressOut} onPress={...}>
  <Animated.View style={press.style}>...</Animated.View>
</Pressable>

const fade = useFadeIn({ delay: 80, rise: 12 }); // pass when: !loading to wait for data
<Animated.View style={fade}>...</Animated.View>

<Pulse scale={1.08} period={1200}>{avatar}</Pulse> // or usePulse() for your own Animated.View
```

All three use React Native `Animated` with the native driver. We did not build `Pulse` on Reanimated worklets: nothing in the app imports Reanimated yet and its behaviour on RN 0.88 + Reanimated 4.7 is unverified on a device, so the first Reanimated story should confirm it on the new dev build before the foundation depends on it. The tokens are plain numbers and work with `withSpring` / `withTiming` unchanged.

## The 60-particle / 60 fps rule

- An effect draws at most **60 particles** (`particleBudget(n, reduced)` clamps; it returns 0 when reduced).
- Particles stop (and unmount) after the effect's duration; ambient effects pause in the background.
- One animated Skia canvas on screen at a time. Animate transforms and opacity only, with the native driver or a Reanimated shared value; never animate layout in a list.
- Check on a mid-range Android phone, not an emulator.

## Needs the new dev build to verify

`expo-haptics` real impacts, `expo-audio` playback (no sound is registered yet), and the vibration fallback on an old build. Jest covers the logic with mocked modules.
