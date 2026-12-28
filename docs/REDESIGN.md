# Warm redesign (MA3-322)

A plum evening (warm cream in the light theme), candle-gold and rose glows, see-through cards with no borders, one rose pill per screen. Same persona, not a dashboard. Components live in `src/components/ui`, colours in `WarmColors` (`src/constants/theme.ts`, read with `useWarm()`). No new native dependency: glows and the candle are `react-native-svg`, motion is `Animated` on the native driver.

First user: the secret note flow, `src/features/secret/components/secret-flow.tsx`.

## Components

| Component | Use |
| --- | --- |
| `WarmScreen` | Wraps a whole screen: gradient, two glows, faint hearts; soft rose controls inside. Give an inner `KeyboardScreen` `style={{ backgroundColor: 'transparent' }}`. `WarmBackground` is the background alone. |
| `WarmTitle` | `title`, `subtitle`, `onBack`. Centred; replaces `ScreenHeader`. |
| `WarmCard` | See-through card; `onPress`, `selected`. Replaces `Card`. |
| `OptionRow` | `icon`, `title`, `detail`, `selected`, `onPress`. With `selected` it is a radio. Replaces `Choice` and tappable rows. |
| `GlowIcon` | The round glowing icon, for your own rows. |
| `WarmButton` | The one main action: `title`, `onPress`, `loading`, `disabled`. Full width in a column. Secondary actions stay `Button`. |
| `PaperField` | Tilted cream paper input: `label` plus `TextInput` props. For words to the partner; short data stays `TextField soft`. |
| `WaxSeal` | Press and hold (800 ms) to act: `source`, `label`, `onDone`, `disabled`, `loading`. A screen reader's double tap acts at once. Only for sending or opening something sealed. |
| `Entrance` | Gentle arrival: `<Entrance index={i}>`. A few cards, not the rows of a long list. |
| `Candle` | A flickering candle, `size`. One per screen. |
| `FloatingHearts` | Already part of `WarmScreen`. |

## Rules

- Keep every accessibility label, role and state the old control had.
- Reduced motion: the components handle it (still hearts and flame, fade only). Endless loops also stop when the app is in the background (`useAmbient()`).
- Text on the background and cards uses the theme's `text` / `textSecondary`; rose text and icons use `useWarm().accent`. `theme.test.ts` checks contrast.
- Don't nest `WarmScreen`. In a sheet or dialog use the cards and buttons without it.

## Still to convert

Adding forms:

- New habit and edit habit (`app/(app)/habit`, `features/habits`)
- New space, new Room and join a Room (`spaces`, `room-new.tsx`, `room-join.tsx`)
- Scheduled message and later letter (`features/room/scheduled`, `later-letter`)
- Our dates and special days (`features/dates`, `our-dates`)
- Adding a memory (form only)
- Monthly sit-down additions (`features/sitdown`)

Screens:

- Home / Tasks list and space screens
- The Room's home and its cards (not the chat)
- Secrets list, history and reader (`room-secrets.tsx`, `secret-reader.tsx`)
- Profile, notifications, backup, privacy, licences
- Sign in and sign up

Light touches only (keep the design): forest / memory tree, days together, memories, Our Monthly Moment. The chat is not touched.
