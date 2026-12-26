# Ma3an design system

Source of truth for how the app looks and feels.

> **Direction:** the couple-first brief ([DESIGN_BRIEF_COUPLE.md](DESIGN_BRIEF_COUPLE.md), approved 2026-12-16) is implemented here by MA3-261 (R10): warm palette, per-space-type accents, compact sizes, theme switch, skeletons. Mockup: [mockups/couple-first.html](mockups/couple-first.html). Screens move to it story by story (R11 home, R12 space screen, R13 add-habit form).

Tokens live in `src/constants/theme.ts`, components in `src/components/ui/`. Open the route `/design` in a dev build to see everything at once (it follows the in-app theme choice).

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

**Warm, calm, for two.** Teal stays the brand and the check color; neutrals are cream and brown-black (light) or warm charcoal (dark) instead of green-grey. Each space type has its own accent that marks *which kind of space it is* (or that both finished), never decoration. The app is a shared quiet routine, not a game: celebrate gently, never shame. A habit is one obvious circle to tap, not a card of fields.

## 3. Color

All text pairs meet WCAG AA (4.5:1) and `src/constants/theme.test.ts` checks every pair in both modes (it fails the build if a palette change breaks one). `scripts/design-brief-contrast.js` prints the ratios. Borders are hairlines, not text; they only need to be visible (at least 1.2:1 on the background, tested).

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#FBF6EF` | `#15110F` | Screen |
| `surface` | `#FFFDF9` | `#201A17` | Cards, sheets, fields |
| `surfaceSoft` (= `backgroundElement`) | `#F4ECE1` | `#2A2320` | Chips, soft tiles, skeleton base |
| `backgroundSelected` | `#EADFD0` | `#352C27` | Pressed, ring track |
| `border` | `#E6DACB` | `#3A312C` | Hairlines, skeleton pulse |
| `text` | `#2B211B` | `#F5EDE5` | Body |
| `textSecondary` | `#64564D` | `#BDAEA2` | Captions |
| `primary` / `onPrimary` | `#0F6B5C` / `#FFFFFF` | `#4FC3A7` / `#06241E` | Check circle, main button |
| `primarySoft` / `primaryText` | `#DDEFE9` / `#0B5246` | `#1C3B33` / `#8FE0CB` | Tonal buttons, info banners |
| `seen` | `#0B6BCB` | `#64B5FF` | The two "seen" ticks in the chat |
| `couple` / `coupleSoft` / `coupleText` | `#A63D4F` / `#F8E2E0` / `#8C2F40` | `#F28C9B` / `#3E2328` / `#F7A8B3` | Couple spaces, "both done" tint |
| `group` / `groupSoft` | `#8A5A00` / `#F6E8C8` | `#E3B04B` / `#3A2F14` | Group spaces (gold) |
| `personal` / `personalSoft` | `#2F6B8A` / `#DEEBF2` | `#7FC0E0` / `#1B3140` | Personal spaces |
| `success`, `warning`, `error` (+ `Soft`) | unchanged | unchanged | Done, careful, errors |
| `streak` / `streakSoft` | `#A34A00` / `#FDE6D0` | `#FF9A3D` / `#40250F` | Flame and streak counts |
| `overlay` | warm 45% | black 60% | Dim behind dialogs and sheets |

**Old names still work.** `backgroundElement` has the value of `surfaceSoft`; `accent` / `accentSoft` have the values of `group` / `groupSoft`. New code should use the new names. `useTheme()` returns the full set for the scheme being drawn.

**Space-type accents.** Use `spaceAccent(type, theme)` (`src/lib/space-accent.ts`) to get `{ main, soft, text }` for `'couple' | 'group' | 'personal'`; every pair is AA-tested. Rule: accents tint tiles, rows and small marks; teal stays the check color. Text over a photo or gradient sits on a `surface` layer, never straight on the image.

## 3b. Chat themes (V6-6)

One colour both partners share (`spaces.chat_theme`, set by `set_chat_theme()`), picked from the chat menu: five ready themes or any colour from the palette. `chatPalette(colour, scheme)` (`src/features/room/theme/palette.ts`) keeps only its hue and strength and sets the lightness of every part itself, so text passes AA for any colour (`palette.test.ts`). It is laid over the theme with `ThemeTintContext` on the chat, search, pinned and starred screens. A chosen theme takes the mood colour's place; with none, the chat follows the mood as before.

## 3a. Theme switch (Light, Dark, Follow phone)

- Setting: `ThemePreference` = `'system' | 'light' | 'dark'` (`src/lib/theme-preference.ts`, pure and tested). Default `system`. Saved in AsyncStorage under `ma3an.theme`, so it survives closing the app.
- `AppThemeProvider` (`src/components/theme-provider.tsx`) wraps the app in `src/app/_layout.tsx`. It reads the saved value before the first render (the splash screen is still showing, so there is no flash), applies it with `Appearance.setColorScheme` (so native dialogs and the status bar follow too) and exposes (from `src/hooks/theme-context.ts`) `useThemePreference()` → `{ preference, scheme, setPreference }`.
- `useColorScheme()` (`src/hooks/use-color-scheme.ts`) now returns the scheme being drawn (the choice, or the phone's), so `useTheme()` and every component follow the choice with no changes. **Never import `useColorScheme` from `react-native` in app code**; use `@/hooks/use-color-scheme`.
- The control is `<ThemeSwitch />` (`src/components/theme-switch.tsx`), in the profile screen under "Appearance". It applies at once, no restart (unlike language).

## 4. Typography

**IBM Plex Sans Arabic** (Arabic and Latin in one family, so mixed text such as "٣ days" keeps one voice). Package `@expo-google-fonts/ibm-plex-sans-arabic`, weights 400, 500, 600, 700, loaded with `useBrandFonts()` (no native build needed). On Android each weight is its own font file: components choose a family from `FontFamily`; never set `fontWeight` on `AppText`.

**Lemonada** 500 (`FontFamily.love`, package `@expo-google-fonts/lemonada`, SIL OFL 1.1) is only for the Room's name at the top of the Room home. It is soft and handwritten in both Arabic and Latin. Its letters are tall: keep the line height near 1.9 times the size.

| Variant | Size / line (Arabic) | Size / line (Latin) | Weight | Use |
| --- | --- | --- | --- | --- |
| `display` | 28 / 44 | 28 / 38 | Bold | Big numbers, hero titles |
| `title` | 22 / 34 | 22 / 30 | Bold | Screen titles |
| `heading` | 17 / 28 | 17 / 24 | SemiBold | Section and sheet titles |
| `body` | 15 / 25 | 15 / 22 | Regular | Text |
| `bodyStrong` | 15 / 25 | 15 / 22 | Medium | Row titles, emphasis |
| `caption` | 13 / 22 | 13 / 18 | Regular | Secondary info |
| `label` | 13 / 20 | 13 / 18 | SemiBold | Buttons, chips |

`AppText` picks the line height by the app language through `typeStyle(variant, language)`; `Typography` is the Arabic scale and `TypographyLatin` the English one. The smallest text is 13dp. Respect the phone's font scale: `AppText` caps it at 1.3 (display, title) and 1.6 (the rest), so rows grow instead of clipping. Numbers go through `formatNumber()` (see docs/I18N.md).

## 5. Shape, size, space, elevation

**Compact scale** (`Sizes` in `theme.ts`). The visible control is small; the touch target stays 48dp (`MinTarget`) through `hitSlop`. Use `hitSlopFor(size)` on any control under 48dp.

| Element | Size (dp) | Constant |
| --- | --- | --- |
| Primary button (one per screen, sticky bar) | 48 | `Sizes.buttonPrimary` (`Button size="lg"`) |
| Button | 40 (+4 hit area each side) | `Sizes.button` |
| Chip | 32 (+8) | `Sizes.chip` |
| Icon button | 40 (+4) | `Sizes.iconButton` |
| Text field | 48 | `Sizes.field` |
| Habit row / check circle / partner avatar | 60 / 40 / 28 | `Sizes.habitRow`, `habitCheck`, `partnerAvatar` |
| Space row (group / personal), couple tile | 56 / 48, 72 | `Sizes.spaceRow`, `personalRow`, `coupleTile` |
| Top bar, 7-day circle | 56, 36 | `Sizes.topBar`, `dayCircle` |
| Card padding, sheet padding | 12, 16 | `Sizes.cardPadding`, `sheetPadding` |
| Section gap, row gap | 16, 8 | `Sizes.sectionGap`, `rowGap` |

- **Radius** `sm 8`, `md 12` (buttons, fields), `row 14` (habit rows), `lg 16` (cards), `xl 24` (sheets), `pill` (chips, avatars).
- **Spacing** `half 2`, `one 4`, `two 8`, `snug 12` (new), `three 16`, `four 24`, `five 32`, `six 64`.
- **Elevation** `elevation('low' | 'mid' | 'high', isDark)`. Light mode uses a soft warm shadow (`#2B211B`); dark mode has no shadows, so cards get a 1dp border.

## 6. Iconography

`@expo/vector-icons`, `MaterialCommunityIcons` family only (outline style, 20 to 24dp), through the `Icon` component. Flame (`fire`) is reserved for streaks, `check` for done. Icons never carry meaning alone: the parent has an `accessibilityLabel`. `@expo/vector-icons` loads its glyph font at runtime through `expo-font`, so no native build is needed.

## 7. Motion and haptics

- Durations: 120ms (press), 200ms (state change), 350ms (entrance), 600ms (ring fill). Ease-out, no bounce on everyday taps.
- Celebrate only milestones (first time everyone is done, streak 7/30/100). Ordinary taps get a quiet count update.
- Sheets slide in 350ms and out in 200ms; skeletons pulse 1.2s. Respect reduced motion (`AccessibilityInfo.isReduceMotionEnabled`): skip celebrations and loops.
- Haptics: **`expo-haptics` is a native module and is not in the current dev build.** Until a new dev build includes it, keep using `Vibration` from React Native for the misbaha counter. Light tap on a check, medium at each 33 and at the target, none on errors.

## 8. Components (`@/components/ui`)

All RTL-safe (only `start`/`end`, `I18nManager`-aware back arrow), 48dp touch targets (compact visuals use `hitSlop`), typed props, colors from `useTheme()`.

| Component | Usage |
| --- | --- |
| `AppText` | `<AppText variant="title" color="textSecondary">…</AppText>` |
| `Button` | `<Button title onPress variant="primary\|secondary\|outline\|ghost\|danger" size="md\|lg" icon="check" loading fullWidth />`. `md` 40dp, `lg` 48dp (the one main action). `loading` disables and announces busy |
| `TextField` | `<TextField label value onChangeText helper error secureTextEntry />`. 48dp, label above, `error` is announced |
| `Card` | `<Card variant="elevated\|outlined\|soft" accent?="couple\|group\|personal" onPress? accessibilityLabel?>`. 12dp padding; `accent` tints with the type's soft color |
| `ListRow` | `<ListRow leading title subtitle? trailing height?={60} accent? onPress? onLongPress? />` the one row shape (radius 14). Habit 60, space 56, personal 48. Keep it calm: title on one line |
| `Chip` | `<Chip label selected onPress icon />` filters and options; 32dp, 48dp touch |
| `ProgressRing` | `<ProgressRing progress size strokeWidth color?>children</ProgressRing>`; Views only (no SVG), clockwise in RTL |
| `Avatar` | `<Avatar name uri? size?={40} done? />` initials on a stable color; `done` adds a tick badge |
| `AvatarStack` | `<AvatarStack people={[{name, uri?, done?}]} size?={28} max?={5} accessibilityLabel? />` overlapping faces and "+n"; `splitStack(total, max)` is the pure part |
| `BottomSheet` | `<BottomSheet visible onDismiss accessibilityLabel?>…</BottomSheet>` rises from the bottom: 24dp top radius, drag handle (drag down to close), 16dp padding, scrolls past 85% height, fades under reduced motion. For habit details, the member sheet, missed days, pickers |
| `ScreenHeader` | `<ScreenHeader title subtitle? onBack? trailing? />` |
| `EmptyState` | `<EmptyState icon title message actionLabel onAction />` say what is missing and offer one next step |
| `Banner` | `<Banner tone="info\|success\|warning\|error" message onDismiss? />` |
| `OfflineBanner` | `<OfflineBanner />` a warning banner ("you're offline, showing the last copy") that renders only while the phone cannot reach the server; put it at the top of any screen that opens from the saved copy |
| `Skeleton` | `<Skeleton width height radius />` 1.2s pulse between `surfaceSoft` and `border`; static under reduced motion |
| `HabitRowSkeleton`, `SpaceRowSkeleton`, `CoupleTileSkeleton`, `SkeletonList` | Placeholders with the real sizes (60, 56/48, 72). `<SkeletonList count={3}>{() => <HabitRowSkeleton />}</SkeletonList>` |
| `Icon` | `<Icon name="fire" size color="streak" />` decorative |
| `SegmentedControl` | `<SegmentedControl options value onChange accessibilityLabel />` two to four exclusive options (kind, language, theme) |
| `Stepper` | `<Stepper onIncrement onDecrement incrementLabel decrementLabel orientation?="horizontal\|vertical">value</Stepper>` minus left, plus right in both languages (section 9.3); `vertical` puts plus above |
| `IconButton` | `<IconButton icon accessibilityLabel onPress tone />` 40dp, 48dp touch |
| `FormSection` | `<FormSection title description tone="default\|danger">…</FormSection>` titled card for settings groups |
| `Dialog` | `<Dialog visible title message actions onDismiss>` themed confirmation; destructive action uses `variant: 'danger'` |

Outside `ui/`: `ThemeSwitch`, `LanguageSwitch` (`src/components/`).

### Feature components (`src/features/<feature>/components/`)

Built from the pieces above and used by one feature only. Listed so nothing in the app is undocumented; if two features need one, move it to `ui/`.

| Component | Feature | Purpose |
| --- | --- | --- |
| `AuthScreen`, `BrandMark` | auth | The shared sign-in and sign-up layout, and the two-circles brand mark |
| `TodayHero` | checkins | The space header: title, background, streak, today's progress and the week strip |
| `WeekStrip` | checkins | The last seven days as dots (done, missed, today) |
| `SectionHeader` | checkins | Section title with my progress as a pill |
| `HabitCard` | checkins | One habit with its check or counter button and members' status |
| `CheckCircle` | checkins | The round check mark that shows done or not done |
| `MemberStatusList` | checkins | Each member's avatar, name and state under a habit |
| `OverflowMenu` | checkins | The "more" menu of the Today screen |
| `TodaySkeleton` | checkins | Loading placeholder shaped like the Today screen |
| `HabitForm` | habits | Add and edit form: kind, target, section, reminder, repeat days |
| `AddSectionSheet` | sections | Small popup that adds a section from the habit form |
| `NicknameRow` | profile | One contact with my private nickname for them |
| `DateTimeSheet` (`components/ui/date-time-sheet`) | all | V6-4: the only date and time picker. A month to tap a day on (month and year wheels for far dates), time on wheels or typed, optional "no time". Do not use the phone's pickers |
| `ReminderField`, `TimePickerSheet`, `RemindersGate` | reminders | Reminder time field, `DateTimeSheet` in time mode, and the gate that syncs local reminders |
| `PushGate` | push | Registers the push token and opens the right space from a tapped notification |
| `SoftContext`, `SOFT_RADIUS` | ui | The soft look: inside it `Button`, `Card`, `TextField`, `SegmentedControl`, `Chip`, `ListRow`, `Dialog` and menus lose their borders and turn very round. Two tones: `'rose'` on the Room screens (`isSoftRoute`), `'teal'` everywhere else, `null` on the secret screens |
| `LetterCard`, `CardAction`, `LetterPopup` | room | A scheduled message as a little letter on every tab: soft rose, an envelope (open once read), its state as a coloured pill with word and icon, small text actions under it. A tap (or its notification) opens the pop-up: the envelope drops in, the seal breaks, the letter rises with a few hearts; still with reduced motion |
| `RoomCard` | room | The Room on the home screen: none yet, waiting, or paired (two pictures on a curved string with a beating heart, the Room's name in the love font, days of us, next date, status, pills for what is new). Soft: no border, very round corners |
| `HistoryCard`, `MonthHeader` | secret | The secrets history: mine at the end in teal, my partner's at the start in rose, folded by month (only the newest open) |
| `HomeSpaceRow`, `SpaceCard` | spaces | A space on the home screen (row and couple tile) |
| `SpaceBackground`, `AppearanceEditor` | spaces | The space's colour or photo background, and the editor for it |

### Loading: skeletons and "keep previous content"

Rule: **a screen never goes blank while it reloads.** The first load shows skeletons with the sizes of the real content (home: one couple tile + three rows; space: avatars, strip, four rows); every later reload keeps the old content on screen.

- `loadState({ hasData, loading, error? })` (`src/lib/loading.ts`) returns `'skeleton' | 'content' | 'refreshing' | 'error'`; draw skeletons only for `'skeleton'`.
- `useKeepPrevious(value)` (`src/hooks/use-keep-previous.ts`) returns the last non-empty value while the new one is `undefined`/`null`.
- Caching and the data layer itself are story D1 (MA3-267); these are only the shared helpers.
- `useReducedMotion()` (`src/hooks/use-reduced-motion.ts`) tells components to skip scale, pulse and slide.

### 8.1 Calm rules (V4-11, MA3-322)

Outside the Room the soft tone is teal, and screens follow four rules:

1. No outlines and no shadows. Space separates things; a soft fill only where something is tappable or selected.
2. One filled button per screen. Other actions are plain text (`ghost`, `dangerText`) or a row.
3. No box inside a box: `FormSection` is a heading and its rows, `ListRow` is open unless tinted.
4. An action appears once per screen.

A choice in a form is one `ValueRow` that opens on a tap. A notice is one quiet line; only errors keep a fill. Confirm dialogs keep filled buttons.

## 9. Right-to-left (RTL) and left-to-right rules

Arabic is the default, so every screen is built RTL-first; English is its mirror. React Native flips `flexDirection: 'row'` by itself in RTL, so most layouts need nothing. The rules below say what mirrors, what never does, and where one-handed use wins. The audit behind them is MA3-266 (QA #18, #48, #49).

### 9.1 The one rule in a sentence

**Layout and sequences follow the reading direction; numbers, times and number lines never do.** A list, a row of chips, tabs, the back arrow and the week strip mirror. A number, a time, the minus/plus of a stepper and a value that grows (a slider, a hue strip) read left to right in both languages, the way every phone shows them.

### 9.2 What mirrors (follows the reading direction)

- **Rows and alignment:** title at the start, controls at the end. Only `start`/`end` (`paddingStart`, `marginEnd`, `start: 16`), never `left`/`right`. `textAlign: 'left' | 'right'` is not mirrored: use `START_ALIGN` (`src/lib/rtl.ts`) or leave it unset (text then follows its own language).
- **Back, forward and "open" arrows:** the back arrow points to the start edge (right in Arabic), the row chevron to the end edge. Only icons that point along the reading direction mirror (arrows, undo, logout; list in `src/lib/direction.ts`). `Icon` flips them in RTL on its own; a new directional icon must be added to that list. Plus, minus, check, trash, chevron-up/down, the flame, the clock and brand logos never mirror.
- **Tabs and segmented controls:** the first option sits at the start (right in Arabic), as in Material and in the phone's own settings. Do not reverse the options array.
- **Sequences in time:** the week strip runs oldest at the start to today at the end (today on the left in Arabic), because the passage of time follows the reading direction.
- **Choice rows** (preset chips, quick goals, colour swatches) start at the start edge.
- **Absolute elements** use `start`/`end` (the member badge); menus anchor to the `end` corner via `alignItems: 'flex-end'`.
- **Fractions in a sentence** ("٣ / ٣٣", "3 of 33") are text and follow the reading direction, so Arabic reads the count first, on the right.

### 9.3 What never mirrors (number lines and times)

- **Steppers:** minus on the left, value in the middle, plus on the right, in Arabic and English alike. `Stepper` lays out through `NUMBER_LINE_ROW` (`numberLineRow()` in `src/lib/direction.ts`), not through the mirrored row; a hand-made minus/plus pair uses the same style (the habit sheet counter does). A vertical stepper (`orientation="vertical"`) puts plus above and minus below.
- **Signed steps** ("+10", "−1") keep the sign before the digits in Arabic too: build them with `signedStepLabel()`, which wraps them in a left-to-right isolate and uses the real minus sign. The misbaha keys (MA3-147) follow the stepper order: −1, +10, +100 from left to right.
- **Times:** hour on the left, minute on the right ("٩:٠٥", "9:05"), in the text (`formatClockTime()`) and in the picker, whose hour and minute columns sit in a `NUMBER_LINE_ROW`. AM/PM ("ص"/"م") stays a word after the time and follows the language.
- **Codes and numbers:** the invite code stays `writingDirection: 'ltr'` and centered. Numbers go through `formatNumber()` (Arabic-Indic digits in Arabic). Phone numbers, codes and times are never split across `<Text>` nodes.
- **Sliders and strips** that show a value (the colour picker's hue, softness and brightness) run left to right (`direction: 'ltr'` on their box) so the touch maths and the colours agree.
- **Circular progress** (`ProgressRing`) fills clockwise in both directions: clocks do not mirror.

### 9.4 One-handed use (right hand in Arabic)

The owner, like most people, holds the phone in the right hand. In Arabic the start edge is also the right edge, so most mirrored layouts already put the main control under the thumb.

- **The everyday action lives in the bottom half or at the start edge:** the habit row's check or counter ring sits at the start (right in Arabic); the misbaha tap disc fills the middle and its keys sit at the bottom; sheet actions ("Done", "Save") are full-width buttons at the bottom of the sheet.
- **Steppers favour the right thumb:** with the number-line rule plus, the more used side, is on the right in both languages.
- **Top corners hold rare actions only** (back, menu, profile, add space). Nothing that is tapped many times a day goes there.
- **Targets:** 48dp minimum (compact visuals use `hitSlop`); keys tapped without looking (misbaha) are 60dp tall and span the width in equal thirds.
- **Destructive actions** never sit where the thumb rests: they go in a dialog with a `danger` button, stacked full width.

### 9.5 Text and inputs

- **Inputs:** put the padding on the `TextInput` itself (`paddingHorizontal`), not only on the wrapper, so text never touches the border. Use `TextField`; it already does this. Email, password and URL fields are Latin: `TextField` sets `writingDirection: 'ltr'` and `textAlign: START_ALIGN` for them (`isLatinInput` in `src/lib/direction.ts`).
- **Mixed text:** keep Arabic, digits and Latin names in one `AppText` with interpolation (`t('key', { name })`); do not glue them with string concatenation across `<Text>` nodes. User-typed Latin text aligns to its own side, which is expected.
- `writingDirection` is honoured on iOS only; on Android direction comes from the text itself. When order must be fixed on Android, use a Unicode isolate (as `signedStepLabel()` does) or a `NUMBER_LINE_ROW`.

### 9.6 Sources

- Material Design, Bidirectionality: layouts, back/forward icons and anything showing the passage of time mirror; numbers, clocks and phone numbers do not; circular progress does not ([m2.material.io/go/design-bidirectionality](https://m2.material.io/go/design-bidirectionality), [m1](https://m1.material.io/usability/bidirectionality.html)).
- Android framework `TimePicker`: hours and minutes are kept left to right in RTL (AOSP fixes for RTL TimePicker layout, bug 62846484).
- Apple HIG, Right to left: flip controls that show progress and keep numeral glyphs; clocks look the same in every language ([developer.apple.com/design/human-interface-guidelines/right-to-left](https://developer.apple.com/design/human-interface-guidelines/right-to-left)). Apple would also flip a stepper; we deliberately do not (9.7).
- Wikimedia Codex, Bidirectionality: date and time field order follows the language, numerals and time icons never mirror ([doc.wikimedia.org/codex/latest/style-guide/bidirectionality.html](https://doc.wikimedia.org/codex/latest/style-guide/bidirectionality.html)).

### 9.7 Decisions and why

- **Steppers do not mirror (QA #48).** Guidelines disagree: Apple mirrors controls that show progress, Material keeps numbers left to right. We keep the stepper a number line because (1) a stepper changes a number, and numbers and times read left to right on Arabic phones; (2) plus on the right puts the more used button under the right thumb in Arabic; (3) English keeps the familiar minus-left, plus-right, so one rule covers both languages; (4) the owner asked for it after using the app.
- **Reminder time as hour : minute columns.** Two horizontal steppers side by side do not fit a 360dp phone without crowding (− 9 + : − 05 +), so each part is a vertical stepper, plus above and minus below, like the phone's own clock wheels. The order matches how the time is read.
- **The week strip still mirrors.** It is a sequence of days, which follows the reading direction (Material), unlike a single time value.

### 9.8 Check

Direction is read once at start, so test by switching the language and restarting (see QA checklist section 11).

## 10. Open items

- Root layout wiring of `useBrandFonts()` is done in `src/app/_layout.tsx`; the splash screen waits for fonts, language and theme.
- `expo-haptics` and `react-native-svg` need a new dev build if we want them later.
- Existing screens still use the old layout (big cards, many stacked sections); R11 (home), R12 (space screen) and R13 (add-habit form) rebuild them with the pieces above.
- The avatar tints in `Avatar` are not part of the AA table (initials sit on a mid tone, per name).
