# Ma3an design system

Source of truth for how the app looks and feels.

> **Next direction (draft, awaiting the owner's approval):** [DESIGN_BRIEF_COUPLE.md](DESIGN_BRIEF_COUPLE.md) (couple-first redesign, MA3-260) proposes a warmer palette, a compact size scale and per-space-type looks. Until it is approved and implemented in R10 (MA3-261), the tokens below stay current. Mockup: [mockups/couple-first.html](mockups/couple-first.html).
 Tokens live in `src/constants/theme.ts`, components in `src/components/ui/`. Open the route `/design` in a dev build to see everything at once (it follows the phone's light/dark setting).

## 1. What we looked at

Search results for design write-ups were thin, so part of this is from the team's own knowledge of the apps. Only the streak findings below are backed by sources.

| App | What works | What we take | What we avoid |
| --- | --- | --- | --- |
| Duolingo | The flame is the one strong signal; milestone days (7, 30, 100, 365) get a bigger celebration than ordinary days ([Duolingo blog](https://blog.duolingo.com/streak-milestone-design-animation/)) | A single warm streak color, bigger celebration only at milestones | Loud mascot, guilt-driven reminders |
| Streaks / Habitify | Ring or dot per habit, calm neutral surface, one accent per habit, lots of whitespace | Ring as the main progress shape; neutral cards | Dense grids that fight Arabic line height |
| Finch | Warm, soft, kind tone; a missed day is not punished | Gentle empty states and copy; no shaming | Cartoon pets (childish for our audience) |
| Headspace / Calm | Generous spacing, soft large radii, muted palette, slow motion | Calm pacing, 16 to 24dp radii, restrained motion | Full-bleed photo backgrounds on every screen |
| Tarteel / Quran.com / Muslim Pro | Deep green plus gold/sand is the familiar Muslim-app mood; large readable Arabic with generous leading; dark mode for night use | Deep teal-green primary, warm sand surfaces, gold accent, tall Arabic line boxes | Ornamental borders and heavy geometric patterns on every card |
| Mobbin's study of 859 streak designs ([article](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)) and Smashing Magazine on streak UX ([article](https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/)) | Streaks work through fear of loss; recovery features (grace days, freezes) soften it | Show the streak, but frame a break as "start again together" | Loss-aversion copy |

Font comparison ([Google Fonts specimen](https://fonts.google.com/specimen/IBM%2BPlex%2BSans%2BArabic/about), [Cairo pairing guide](https://madegooddesigns.com/cairo-font-pairings/)): IBM Plex Sans Arabic is built for interfaces and shares its design with Plex Latin. Cairo and Tajawal are good alternatives. Noto Kufi Arabic is a geometric display face, too angular for body text.

## 2. Brand direction

**Calm, warm, trustworthy.** A deep teal-green (not the usual bright "Islamic green") with sand-colored surfaces and a muted gold accent. The app is a shared quiet routine, not a game: celebrate gently, never shame. Cards are soft and roomy, numbers are large and clear, and color carries meaning only (progress, streak, errors).

## 3. Color

All text pairs below meet WCAG AA (4.5:1). `src/constants/theme.test.ts` checks every pair, so a palette change that breaks contrast fails the tests.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#FAF7F2` | `#0D1412` | Screen |
| `surface` | `#FFFFFF` | `#16201D` | Cards, fields |
| `backgroundElement` | `#F1ECE3` | `#16201D` | Soft cards, chips |
| `backgroundSelected` | `#E6DFD2` | `#22302B` | Pressed, ring track, skeleton |
| `border` | `#E2DACB` | `#2A3A35` | Hairlines |
| `text` | `#1B2421` | `#EEF3F0` | Body (14.9:1 / 16.6:1 on background) |
| `textSecondary` | `#556560` | `#A3B2AC` | Captions (5.8:1 / 8.5:1) |
| `primary` | `#0F6B5C` | `#4FC3A7` | Main actions, ring (6.0:1 / 8.6:1) |
| `onPrimary` | `#FFFFFF` | `#06241E` | Text on primary (6.4:1 / 7.6:1) |
| `primarySoft` / `primaryText` | `#DCEFE9` / `#0B5246` | `#1C3B33` / `#8FE0CB` | Tonal buttons, banners (7.6:1 / 8.0:1) |
| `accent` / `accentSoft` | `#8A5A00` / `#F6E8C8` | `#E3B04B` / `#3A2F14` | Gold highlights (5.9:1 / 8.4:1 on surface) |
| `success` | `#1E7A3C` | `#5FD18A` | Done (5.4:1 / 8.7:1) |
| `warning` | `#8F5400` | `#F0B24A` | Careful (6.1:1 / 8.9:1) |
| `error` | `#B3261E` | `#FF8A80` | Errors (6.5:1 / 7.3:1) |
| `streak` / `streakSoft` | `#A34A00` / `#FDE6D0` | `#FF9A3D` / `#40250F` | Flame and streak counts (5.9:1 / 7.9:1 on surface) |

The five original keys (`text`, `background`, `backgroundElement`, `backgroundSelected`, `textSecondary`) keep their names, so existing screens pick up the new palette without edits. `useTheme()` returns the full set for the current system scheme.

## 4. Typography

**IBM Plex Sans Arabic** (Arabic and Latin in one family, so mixed text such as "٣ days" keeps one voice). Package `@expo-google-fonts/ibm-plex-sans-arabic`, weights 400, 500, 600, 700. It loads through `expo-font` (already installed), so it needs **no new native build**. Call `useBrandFonts()` once near the root (see Open items).

On Android each weight is its own font file: components choose a family from `FontFamily`; never set `fontWeight` on `AppText`.

| Variant | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `display` | 32 / 48 | Bold | Big numbers, hero titles |
| `title` | 24 / 36 | Bold | Screen titles |
| `heading` | 18 / 28 | SemiBold | Section and card titles |
| `body` | 16 / 26 | Regular | Text |
| `bodyStrong` | 16 / 26 | Medium | Emphasis |
| `caption` | 14 / 22 | Regular | Secondary info |
| `label` | 14 / 20 | SemiBold | Buttons, chips |

Line height is at least 1.4x because Arabic marks need vertical room. Numbers go through `formatNumber()` (Arabic-Indic digits in Arabic, Latin in English; see docs/I18N.md).

## 5. Shape, space, elevation

- **Radius** `sm 8`, `md 12` (buttons, fields), `lg 16` (cards), `xl 24` (sheets), `pill`.
- **Spacing** the existing scale: 2, 4, 8, 16, 24, 32, 64.
- **Touch target** at least 48dp (`MinTarget`).
- **Elevation** `elevation('low' | 'mid' | 'high', isDark)`. Light mode uses soft warm shadows; dark mode has no shadows, so cards get a 1dp border.

## 6. Iconography

`@expo/vector-icons`, `MaterialCommunityIcons` family only (outline style, 20 to 24dp), through the `Icon` component. Flame (`fire`) is reserved for streaks, `check` for done. Icons never carry meaning alone: the parent has an `accessibilityLabel`. `@expo/vector-icons` loads its glyph font at runtime through `expo-font`, so no native build is needed.

## 7. Motion and haptics

- Durations: 120ms (press), 200ms (state change), 350ms (entrance), 600ms (ring fill). Ease-out, no bounce on everyday taps.
- Celebrate only milestones (first time everyone is done, streak 7/30/100). Ordinary taps get a quiet count update.
- Respect reduced motion (`AccessibilityInfo.isReduceMotionEnabled`): skip celebrations and loops.
- Haptics: **`expo-haptics` is a native module and is not in the current dev build.** Until a new dev build includes it, keep using `Vibration` from React Native for the misbaha counter. Light tap on a check, medium at each 33 and at the target, none on errors.

## 8. Components (`@/components/ui`)

All RTL-safe (only `start`/`end` properties, `I18nManager`-aware back arrow), min 48dp targets, typed props, and take colors from `useTheme()`.

| Component | Usage |
| --- | --- |
| `AppText` | `<AppText variant="title" color="textSecondary">…</AppText>` |
| `Button` | `<Button title="حفظ" onPress={…} variant="primary\|secondary\|outline\|ghost\|danger" size="md\|lg" icon="check" loading fullWidth />`. `loading` disables and announces busy |
| `TextField` | `<TextField label="الاسم" value onChangeText helper error secureTextEntry />`. Label above, show/hide eye for passwords, `error` is announced |
| `Card` | `<Card variant="elevated\|outlined\|soft" onPress? accessibilityLabel?>`. With `onPress` it is one button |
| `Chip` | `<Chip label selected onPress icon />` filters and options; 40dp visual, 48dp hit area |
| `ProgressRing` | `<ProgressRing progress={0.66} size={72} strokeWidth={8} color?>children</ProgressRing>`; built from Views (react-native-svg is native and not installed), clockwise in RTL too, 1/72 resolution |
| `Avatar` | `<Avatar name uri? size? />` initials on a stable color from the name |
| `ScreenHeader` | `<ScreenHeader title subtitle? onBack? trailing? />` |
| `EmptyState` | `<EmptyState icon title message actionLabel onAction />` say what is missing and offer one next step |
| `Banner` | `<Banner tone="info\|success\|warning\|error" message onDismiss? />` inline message; errors are announced |
| `Skeleton` | `<Skeleton width height radius />` loading placeholder |
| `Icon` | `<Icon name="fire" size color="streak" />` decorative |
| `SegmentedControl` | `<SegmentedControl options={[{ value, label, icon? }]} value onChange accessibilityLabel />` two to four exclusive options (kind, language) |
| `Stepper` | `<Stepper onIncrement onDecrement incrementLabel decrementLabel>value</Stepper>` minus, your own value, plus |
| `IconButton` | `<IconButton icon accessibilityLabel onPress tone="default\|primary\|danger" />` 48dp icon-only button |
| `FormSection` | `<FormSection title description tone="default\|danger">…</FormSection>` titled card for settings groups; `danger` outlines it in red |
| `Dialog` | `<Dialog visible title message actions onDismiss>` themed confirmation sheet; destructive action uses `variant: 'danger'` |

## 9. Right-to-left (RTL) rules

Arabic is the default, so every screen is built RTL-first. React Native flips `flexDirection: 'row'` by itself in RTL, so most layouts need nothing; the rules below cover what it does not flip.

- **Sides:** only `start`/`end` (`paddingStart`, `marginEnd`, `start: 16`), never `left`/`right`. `textAlign: 'left' | 'right'` is not mirrored: use `START_ALIGN` (`src/lib/rtl.ts`) or leave it unset (text then follows its own language).
- **Inputs:** put the padding on the `TextInput` itself (`paddingHorizontal`), not only on the wrapper, so text never touches the border. Use `TextField`; it already does this. Email, password and URL fields are Latin: `TextField` sets `writingDirection: 'ltr'` and `textAlign: START_ALIGN` for them (`isLatinInput` in `src/lib/direction.ts`).
- **Icons:** only icons that point along the reading direction mirror (arrows, undo, logout; list in `src/lib/direction.ts`). `Icon` flips them in RTL on its own. Plus, check, trash, chevron-up/down, the flame and brand logos never mirror. A new directional icon must be added to that list.
- **Codes and times:** the invite code stays `writingDirection: 'ltr'` and centered. Numbers go through `formatNumber()`, times through `formatClockTime()`.
- **Order:** rows, steppers and the week strip flip with the layout (time runs right to left in Arabic). Do not reverse arrays by hand.
- **Absolute elements** use `start`/`end` (the floating button, the member badge); menus anchor to the `end` corner via `alignItems: 'flex-end'`.
- **Mixed text:** keep Arabic, digits and Latin names in one `AppText`; do not glue them with string concatenation across `<Text>` nodes. User-typed Latin text aligns left on its own, which is expected.
- **Check:** direction is read once at start, so test by switching the language and restarting (see QA checklist section 11).

## 10. Open items

- Root layout wiring: call `useBrandFonts()` in `src/app/_layout.tsx` and keep the splash screen until it returns true. Not done here because other branches edit that file. Until then only the `/design` route loads the font; other screens show the system font on Android.
- `expo-haptics` and `react-native-svg` need a new dev build if we want them later.
- Dark/light follows the system only; no in-app switch.
