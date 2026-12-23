# Couple-first design brief (R9, MA3-260)

Status: **draft for the owner's approval.** Nothing in R10 to R15 (MA3-261 to MA3-265) starts until the owner says yes. This brief changes no app code. It feeds [DESIGN.md](DESIGN.md) (the system), [I18N.md](I18N.md) (the strings) and the stories below.

| Story | What it takes from this brief |
| --- | --- |
| R10 MA3-261 design system, theme switch | Section 5 (palette, sizes, motion, skeletons) |
| R11 MA3-262 home | Sections 3 and 4.1 |
| R12 MA3-263 space screen | Sections 3, 4.2, 4.3, 4.5 |
| R13 MA3-264 add-habit form | Section 4.4 |
| R14 MA3-265 warm copy | Section 6 |

To look at it instead of reading it: open [mockups/couple-first.html](mockups/couple-first.html) in a browser (no server). It has a light/dark switch and an Arabic/English switch.

## 1. The problem, in the owner's words

Source: the owner's phone test of the dev build, 2026-12-16 ([QA_TRIAGE.md](QA_TRIAGE.md), raw log of 25 items). Audience: **couples first, then friends and family. Not office or company users.**

| # | What the owner said (shortened) | What it means for the design |
| --- | --- | --- |
| 2 | "UI cards are too big." It applies to all screens: cards, home, the space screen. "It feels like a tasks app, not a couples app." Habit cards feel like Jira or Slack. Wants a senior product designer's pass. | One compact scale; a different shape for a habit than a ticket |
| 4 | Habit cards carry too much (title, counter, member names, done together). Wants only the main info; details on tap. | Card = title, my control, partner status. Detail sheet on tap |
| 6 | Titles, labels and wording (Arabic and English) "sound like a task app". Wants warm, personal, couple-friendly copy. | Tone rules and word list (section 6) |
| 8 | "Warmer overall": redesign UI, UX and the palette so the app tells one story for couples, friends and family. Needs a brief and approval before building. | This document |
| 15 | A Couple space should look and feel different from Personal and Group: warmer, more intimate, exactly two people, no group or member-management feel. | Personas and rules per space type (section 3) |
| 21 | Home is one long stack of big cards. Wants spaces grouped by type, compact, collapsible or tabbed. | Home structure (section 4.1) |
| 24 | Buttons and cards are too big everywhere. Wants one compact scale in the design system. | Size scale (section 5.2) |

Related items this brief also settles: #3 (background on the whole screen), #16 (missed days), #19 (nicknames inside the space), #17 (theme switch), #7 and #9 to #14 (add-habit form), #23 (skeletons instead of flashes). Reference named by the owner: **Love Canvas**.

What exists today (read from the code, 2026-12-16): the home is a greeting, a "Today" summary card with a ring, a heading, then one `SpaceCard` per space, and a floating button. Sign out sits under the first space card. Buttons are 48dp (56dp large), cards have 16dp padding and a 16dp radius, body text is 16/26. All spaces use the same card whatever their type.

## 2. Research: what makes an app feel warm and personal

Method and honesty note. I searched the web for each app. For most apps the only retrievable sources were App Store or Google Play listings and a few articles, so claims below are **what the app says about itself** or what a named article says, not my own testing of the app. Claims marked *general knowledge* are not sourced. The owner's reference "Love Canvas" is not one app: the searches found at least three apps with that name (see the first row), so **question Q1** asks which one he meant. This does not change the patterns.

| App | Observed pattern (with source) | Pattern we take |
| --- | --- | --- |
| **LoveCanvas** (iOS, by Koki Yoshimoto): "for drawing and sharing feelings on a canvas", for couples only ([App Store](https://apps.apple.com/au/app/lovecanvas/id6755767355)). **LoveCanvas: Couples Drawing** (Android, DevNado): draw on the partner's lock or home screen, shared backgrounds, mood widgets, a relationship day counter, and says drawings are shared only between the two ([Google Play](https://play.google.com/store/apps/details?id=com.devnado.lovecanvas)). A third, "Love Canvas" by I Choose You, is turn-based: one draws, the other adds on top ([article](https://ichooseyou.app/couples-drawing-app/)). | The product is *the two of you*, not a list. The shared surface (canvas, background, counter) is personal and made by both. Closed to exactly two. | **The space is a shared personal surface**: its own background across the whole screen, both faces on top, a together-counter. No feature list chrome. |
| **Hunny**, **Together**, **Couple+** | Widgets for a day counter, distance, partner's mood and a shared doodle ([Hunny](https://apps.apple.com/us/app/-/id6756317495), [Together](https://apps.apple.com/us/app/id6759302167)); anniversary counters with custom backgrounds ([Couple+](https://apps.apple.com/us/app/-/id1606367028)). | A relationship counter ("days together") and a custom background are the usual warm anchors. | Show a *together streak* on the couple screen; background is the star. Widgets and special dates stay phase 2 (see `ROADMAP_PLAN.md`). |
| **Between**-style apps (UsTwo, Duet) | UsTwo calls itself "a private space for two" with notes, moods and important dates ([listing](https://apps.apple.com/us/app/id6764366774)). Duet says it skips romance prompts and affection scores ([listing](https://apps.apple.com/app/id6503354460)). I could not retrieve Between's own page, so I cite the two neighbours. | "Private space for two" is the framing. Scoring a relationship feels clinical. | Say "for the two of us", never rank partners against each other; no "who did more" numbers. |
| **Paired** | One question a day; you answer privately and see the partner's answer once you both answered; one subscription unlocks both partners ([App Store](https://apps.apple.com/app/id1469609343)). | Small daily ritual, shared by design; reveal moments rather than dashboards. | A quiet "together" moment when both finish a habit (section 5.4). Nothing about questions or paywalls. |
| **Lovewick** | Reminders of important details ("forget-me-nots"), date ideas, countdowns and a shared memory timeline ([App Store](https://apps.apple.com/app/id1516199115)). | Affection through small remembered details. | Private nickname for the partner (already built) is the same idea; keep it close to the partner's face. |
| **Finch** | Reviewers describe no scolding when goals are skipped; Slate contrasts its "gentle parenting" with Duolingo's cheeky reminders ([Engadget](https://www.engadget.com/apps/this-self-care-virtual-pet-is-helping-me-get-my-act-together-160027169.html), [Slate](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html)). The reviews do not say how missed days are handled in detail. | A missed day is information, not a failure. | Missed-days view says "slipped by", offers "start again together", never red alarms. |
| **Duolingo** | Streak Freeze lets a learner pause a streak for a day ([Duolingo blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)); the milestone design swapped balloons for a fire-themed owl image ([blog](https://blog.duolingo.com/streak-milestone-design-animation)). Mobbin's study of 859 streak designs argues streaks run on fear of loss and that missing one day has little effect on whether a habit sticks ([Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)). | One symbol (flame), big celebration only at milestones; recovery softens fear. | Keep our flame; no loss-aversion copy; grace is a later feature (open question Q9). |
| **Streaks** | Apple Design Award winner; each habit is a large button completed by press and hold ([App Store](https://apps.apple.com/us/app/streaks/id963034692)). The listing says up to 24 habits. | A habit is **one obvious circle to tap**, not a card of fields. | The check control is the biggest thing on the row; everything else is secondary text. |
| **Headspace** | Apple's "Behind the Design" says the illustration and colour serve a warm, friendly feel ([Apple](https://developer.apple.com/news/?id=fkfnhq8u)); Print Magazine says the bright palette stands apart from the blues and greys typical of mental-health branding and was checked for contrast ([Print](https://www.printmag.com/branding-identity-design/headspaces-refreshed-identity-offerings-signal-new-era-of-empowered-well-being/)). | Warm colour and rounded shapes beat cold blue-grey; accessibility still checked. | Warm cream surfaces, rose accent for couples, contrast verified (section 5.1). |

General knowledge, not sourced (treat as design judgement, the owner can overrule):

- Tasks tools (Jira, Slack) look like tasks tools because of dense rows, status labels, many small badges, equal-weight cards and neutral blue-grey colour. Warm apps use one dominant element per screen, people's faces, soft shadows and a limited palette.
- Faces beat words. A partner's avatar with a small tick says more than "Partner finished".
- Fewer, calmer states. A habit has three states: not yet, mine done, both done.
- Arabic UI reads best with generous line height and few font sizes (see DESIGN.md).

### The ten patterns we adopt

1. The space is about **two people**: both faces are always visible at the top of a couple space.
2. A **whole-screen background** the couple chooses (colour, gradient or photo).
3. A **together counter** (flame and days) as the one big number.
4. **One tap target per habit**, large and round.
5. **Faces, not labels**: partner state is an avatar with a tick and a time.
6. **No scores, no ranking** between partners.
7. **No shame**: missed days are neutral and offer a fresh start.
8. **Celebrate rarely**: a soft moment when both finish; confetti only for milestones.
9. **Warm neutrals** (cream and brown-black) rather than blue-grey, in light and dark.
10. **Details on demand**: tap for the sheet, otherwise the screen stays calm.

## 3. Personas and rules per space type

Same app, three moods. The type is chosen at creation and cannot change (the DB already enforces it), so each type can have its own look.

| | **Couple** | **Group** (friends, family) | **Personal** |
| --- | --- | --- | --- |
| Who | Exactly two. The invite works once. No third person can join. | 3 or more, up to the space's `max_members` (set in the database; see Q12). | Only me. |
| Persona | "The two of us". Intimate, quiet, a little playful. | "Our circle". Friendly, light, encouraging. | "Just me". Calm, private, focused. |
| Accent | Rose `couple` over the teal base | Gold `group` | Soft blue `personal` |
| Tone (en) | "you and Sara", "together", "us" | "everyone", "the group", "our circle" | "you", "your" |
| Tone (ar) | يخاطب الاثنين بصيغة المثنى: «معًا»، «أنتما»، «بيننا» | الجمع: «أنتم»، «لمّتنا» | المفرد: «أنت»، «يومك» |
| Top of screen | Two overlapping avatars, first names (private nickname wins), together streak | Row of avatars (up to 5, then "+n"), group name, group streak | Name of the space, my streak |
| Habit row | My check and the partner's avatar-with-state | My check and a stack of mini avatars with a count ("٣ من ٥") | My check only |
| Members | **No members list.** Tapping the partner's avatar opens the member sheet. No "remove member", no "owner" badge, no "invite members" after the partner joined. Leave lives in the space menu as "leave this space" with a calm confirm. | Members list is allowed (owner, remove, invite) because it is real management. | None. |
| Background | Default: soft rose-to-cream gradient. Whole screen. | Default: warm gold-to-cream. Whole screen. | Default: plain cream. Whole screen. |
| Motion | A warm pulse on the partner's avatar when they finish | Mini avatars fill in | Ring fills |
| Empty state | "Invite your partner" with a share-code button | "Invite your people" | "Add your first habit" |
| Never | Group words (members, admin, owner), badges, leaderboards | Rankings of members | Social words |

Home treats the types the same way (section 4.1): Couple spaces come first and look different (wide tile with both avatars), Group spaces are compact rows with an avatar stack, Personal spaces are the most compact rows.

## 4. Screen structure

Wireframes are text. They are drawn left to right (English). **Arabic is the mirror image**: everything marked "start" sits on the right. Exception: numbers, times and steppers do not mirror (minus left, plus right, hour before minute in both languages; DESIGN.md section 9.3). Heights are in dp. `[ ]` is a button or tap target, `( )` is an avatar.

### 4.1 Home

Goals: five spaces fit on one screen without scrolling; sign out gone; new and join are one tap away; couple spaces feel special.

```
┌───────────────────────────────────────┐
│ Good evening, Khaled        [+]  (K)  │  top bar 56: greeting, add menu, profile avatar
│ 5 of 8 done today · 🔥 12             │  one quiet line (no summary card)
├───────────────────────────────────────┤
│ ♥ For the two of us                   │  section header (type, 13dp, secondary)
│ ┌───────────────────────────────────┐ │
│ │ (K)(S)  Us                  🔥 12 │ │  couple tile, 72dp, rose tint
│ │         3 of 4 today · Sara done  │ │
│ └───────────────────────────────────┘ │
│ ◎ Our circles                      ⌄  │  collapsible header
│ │ (A)(B)(C) +2  Family       4 of 6 ││  row 56dp, avatar stack, thin ring
│ │ (D)(E)        Friends      2 of 3 ││
│ ○ Just me                          ⌄  │
│ │ ◔ Morning routine          2 of 3 ││  row 48dp
│                                       │
│  Start something new  ·  Join a code  │  text row at the end of the list
└───────────────────────────────────────┘
```

Rules:

- Order: Couple, Group, Personal. A type with no space is not shown, except when the user has no space at all (empty state).
- One top-bar **[+]** opens a small sheet with "New space" and "Join with a code". The same two actions repeat as one quiet text row at the end of the list, so they are reachable without scrolling when the list is short. No big floating button.
- **Sign out is only in the profile** (4.6). The home has no destructive action.
- Group headers collapse. Personal collapses automatically when there are more than three. State is remembered.
- The summary card disappears. The greeting and one line carry the day: "5 of 8 done today" and the best streak.
- Loading: three skeleton rows in the same sizes (no layout jump). Pull to refresh stays.
- Empty: one warm illustration-free block, two choices: "Start a space" and "I have a code". Copy in section 6.

### 4.2 Couple space screen

Goals: the background covers the **whole** screen (#3); only the essentials on each habit (#4); partner is a face, not a member row (#15, #19); missed days from the 7-day strip (#16).

```
┌───────────────────────────────────────┐   ← background image/gradient fills the screen
│ ‹                              ⋯      │  back, space menu (appearance, leave)
│                                       │
│           (K)(S)                      │  avatars 56dp, overlapping; tap partner → member sheet
│          Khaled & Sara                │  names, nickname for the partner if set
│            🔥 12 days together        │
│                                       │
│  M  T  W  T  F  S  S                  │  7-day strip, 36dp circles
│  ●  ●  ◐  ●  ○  ●  ◌                  │  ● all done, ◐ partly, ○ slipped by, ◌ today
├───────────────────────────────────────┤  content sheet, rounded top 24, 92% opaque surface
│ Morning                    2 of 3     │  section: 13dp caption, no card
│ ┌───────────────────────────────────┐ │
│ │ (✓)  Morning adhkar      (S)✓ 7:40│ │  habit row 60dp: my check, title, partner state
│ │ (◔)  Read together         (S) ·  │ │
│ └───────────────────────────────────┘ │
│ Evening                    0 of 1     │
│ │ (○)  Walk after dinner     (S) ·  │ │
│                                       │
│                             [ + ]     │  small add button (40), end side
└───────────────────────────────────────┘
```

Habit row anatomy (60dp, radius 16, padding 12):

- **Start:** my control. Check habit: a 40dp circle, tap to toggle. Counter habit: a 40dp ring with my count inside; tap adds one, long press opens the counter screen.
- **Middle:** the title (one line, 15dp). Nothing else. A counter shows "٣٣ من ١٠٠" in the caption only when started.
- **End:** the partner: 28dp avatar. States: empty ring (not yet), ring filling (counter), tick badge (done) and, when done, the finish time in 12dp caption ("7:40"). When both are done the row gets a soft rose tint and the two avatars join; nothing else changes.
- **Tap the row** (not the check): opens the **habit sheet** with both people's progress in full, streak, time finished, edit, delete. The partner's detail lives only here.
- The row never shows: member names, "done together" text, edit pencil, section menus, repeat info.

Tap on a day in the 7-day strip opens the **missed-days sheet**:

```
┌───────────────────────────────────────┐
│ Tuesday, 3 habits slipped by          │
│ ─────────────────────────────────     │
│ Morning adhkar       (K) ✓   (S) ○    │
│ Read together        (K) ○   (S) ○    │
│ Walk after dinner    (K) ✓   (S) ✓    │  finished ones are listed too, greyed
│                                       │
│          [ Start fresh today ]        │  closes the sheet
└───────────────────────────────────────┘
```

Read-only (editing past days is open question Q6). Same data as the strip, so the numbers match.

**Member sheet** (tap partner avatar): photo 96dp, real name, field "Nickname" with the hint "Only you see this", Save. For a couple there is no remove button. (Group version has it, see 4.5.)

### 4.3 Group space screen

Same skeleton as 4.2, different top and a members affordance.

```
┌───────────────────────────────────────┐   gold-tinted background (or the group's own)
│ ‹                        (+)  ⋯       │  invite, menu
│        Family                         │
│   (A)(B)(C)(D) +2      🔥 5 days      │  avatar row, tap one → member sheet
│   M  T  W  T  F  S  S                 │
├───────────────────────────────────────┤
│ Morning                    4 of 6     │
│ │ (✓)  Morning adhkar   (A)(B)(C)+1 3/6││ my check, title, avatar stack + "3 of 6"
└───────────────────────────────────────┘
```

Group detail sheet lists everyone with their state, newest finish first, **sorted by finish time, not by name or score**. Members list (owner, remove, invite) lives in the menu, never on the main screen.

### 4.4 Add-habit form

Goals: compact, calm, **Add always visible**, every current option kept (#7, #9 to #14). Opens as a full screen with a sticky bottom bar.

```
┌───────────────────────────────────────┐
│ ✕   New habit                         │  header 52
├───────────────────────────────────────┤
│ [ Habit name                        ] │  field 48
│ Quick pick: ‹ Subhan Allah · Alhamdulillah · Allahu Akbar ›   one scrolling chip row
│                                       │
│ Type   [ ✓ Check | ⟲ Counter ]        │  segmented control 40
│ Goal   [–]  100  [+]    (counter only)│  stepper, tap number to type
│                                       │
│ Section  (Morning)(General)(Afternoon)(＋)   chips; ＋ opens a small popup
│ Repeat   S M T W T F S   (every day)  │  7 day chips 36dp, all on by default
│ Remind   [🕘 8:30 AM ]   or  Off      │  chip opens the time picker
├───────────────────────────────────────┤
│        [        Add habit        ]    │  sticky bar, 48, above keyboard
└───────────────────────────────────────┘
```

Details:

- **Presets** are one horizontally scrolling chip row, not a list of cards. Tapping a preset fills the name (and sets the counter goal).
- **Section chips** replace the separate page. **＋** opens a bottom popup with one field and "Add"; it returns to the form with the new chip selected. Manage and reorder sections remain in the space menu.
- **Time picker** (bottom sheet, opens from the clock chip): hour and minute are two typeable fields; − and + still step 5 minutes; an AM/PM toggle appears when the setting is 12h. Default follows the phone; the setting is in Profile (section 4.6).
- **Repeat** day chips use the schedule story MA3-40; in R13 they ship disabled-hidden until MA3-40 lands (it is in the same sprint), so the layout does not change later.
- Validation errors appear under the field in the error colour, short, and never move the sticky bar.
- Edit mode is the same form with "Save" and a quiet "Delete habit" text button at the very end.

### 4.5 Member sheet

Bottom sheet, 24dp top radius, drag handle.

```
┌───────────────────────────────────────┐
│               ───                     │
│              (  S  )  96dp            │
│               Sara                    │  real name, 17dp
│     [ Nickname: "my sunshine"       ] │  placeholder "Add a private nickname"
│     Only you see this                 │  13dp secondary, lock icon
│            [   Save   ]               │
│  ─────────────────────────────────    │
│  (group only, owner only)             │
│   Remove from the space               │  text button, error colour
└───────────────────────────────────────┘
```

Profile no longer lists nicknames (QA #19). The existing private-nickname rule is unchanged (RLS keeps it per person).

### 4.6 Profile and settings

```
┌───────────────────────────────────────┐
│ ‹  Me                                 │
│            (  K  )  change photo      │  Google photo by default (bug story B3)
│            Khaled                     │  tap to edit name
│            khaled@…                   │
│ ─ Look ──────────────────────────     │
│ Appearance   (Light | Dark | Phone)   │  segmented, saved on the device
│ Language     (العربية | English)      │  note: "applies when you reopen the app"
│ Time format  (12h | 24h | Phone)      │
│ ─ Notifications ─────────────────     │
│ Reminders / permission hint           │
│ ──────────────────────────────────    │
│ Sign out                              │  text row, error colour, confirm dialog
└───────────────────────────────────────┘
```

Sign out is the only destructive row and sits at the very bottom, away from daily taps.

## 5. Visual language

Decision: **keep the teal and sand brand** (it is already in `theme.ts` and the app icon, and teal plus cream is calm and trustworthy). Warm it in three ways: (1) neutrals move from green-grey to **cream and brown-black** (light) and **warm charcoal** (dark); (2) add one **accent per space type**, led by a rose for couples; (3) soften shadows. I do not propose a new brand colour; Q4 asks the owner to confirm the rose.

### 5.1 Palette and contrast

Hex values below are the proposal for R10. Contrast was computed with [scripts/design-brief-contrast.js](../scripts/design-brief-contrast.js) (WCAG 2.x relative luminance); **every text pair passes AA (4.5:1)**; the border pair is a hairline, not text, and only needs to be visible. Run `node scripts/design-brief-contrast.js` to reproduce.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#FBF6EF` | `#15110F` | Screen |
| `surface` | `#FFFDF9` | `#201A17` | Cards, sheets, fields |
| `surfaceSoft` (was `backgroundElement`) | `#F4ECE1` | `#2A2320` | Chips, soft tiles |
| `border` | `#E6DACB` | `#3A312C` | Hairlines (1.28:1 / 1.48:1 on background) |
| `text` | `#2B211B` | `#F5EDE5` | Body |
| `textSecondary` | `#64564D` | `#BDAEA2` | Captions |
| `primary` (teal, unchanged) | `#0F6B5C` | `#4FC3A7` | Check circle, main button |
| `onPrimary` | `#FFFFFF` | `#06241E` | Text on primary |
| `primarySoft` / `primaryText` | `#DDEFE9` / `#0B5246` | `#1C3B33` / `#8FE0CB` | Tonal chips |
| `couple` / `coupleSoft` / `coupleText` | `#A63D4F` / `#F8E2E0` / `#8C2F40` | `#F28C9B` / `#3E2328` / `#F7A8B3` | Couple accent |
| `group` / `groupSoft` | `#8A5A00` / `#F6E8C8` | `#E3B04B` / `#3A2F14` | Group accent (gold, as today's `accent`) |
| `personal` / `personalSoft` | `#2F6B8A` / `#DEEBF2` | `#7FC0E0` / `#1B3140` | Personal accent |
| `success`, `error`, `streak`, `streakSoft` | `#1E7A3C`, `#B3261E`, `#A34A00`, `#FDE6D0` | `#5FD18A`, `#FF8A80`, `#FF9A3D`, `#40250F` | Unchanged from today |

Contrast results (ratio, minimum 4.5 for text):

| Pair | Light | Dark |
| --- | --- | --- |
| `text` on `background` | 14.62 | 16.20 |
| `text` on `surface` | 15.47 | 14.84 |
| `text` on `surfaceSoft` | 13.42 | 13.33 |
| `textSecondary` on `background` | 6.55 | 8.70 |
| `textSecondary` on `surface` | 6.94 | 7.97 |
| `textSecondary` on `surfaceSoft` | 6.02 | 7.16 |
| `primary` on `surface` | 6.31 | 7.94 |
| `primary` on `background` | 5.96 | 8.67 |
| `onPrimary` on `primary` | 6.41 | 7.58 |
| `primaryText` on `primarySoft` | 7.62 | 7.95 |
| `couple` on `surface` | 6.08 | 7.37 |
| `couple` on `background` | 5.74 | 8.04 |
| `coupleText` on `coupleSoft` | 6.53 | 7.59 |
| `group` on `surface` | 5.83 | 8.66 |
| `group` on `groupSoft` | 4.88 | 6.63 |
| `personal` on `surface` | 5.76 | 8.61 |
| `personal` on `personalSoft` | 4.81 | 6.74 |
| `success` on `surface` | 5.29 | 8.98 |
| `error` on `surface` | 6.43 | 7.53 |
| `streak` on `streakSoft` | 4.92 | 6.67 |

Rules:

- Accent colours carry **meaning** (which kind of space, who finished), not decoration.
- Text over a photo or gradient background always sits on a `surface` layer (the content sheet or a 60% scrim chip), never directly on the photo, so contrast does not depend on the image.
- R10 must update `src/constants/theme.ts` and `theme.test.ts` with these tokens; the existing contrast test then guards them. The five original key names stay (see DESIGN.md).

### 5.2 Compact size scale

Principle: the touch target stays 48dp (Android guideline, our accessibility floor) while the **visible** control is smaller. Small controls get a larger invisible hit area (`hitSlop`), so compactness does not cost accessibility. Today: button 48/56, card padding 16, body 16/26.

| Element | Today | Proposed |
| --- | --- | --- |
| Primary button (full width, sticky bar) | 56 | **48** |
| Button, standard | 48 | **40** (hit area 48) |
| Chip | 40 | **32** (hit area 48) |
| Icon button | 48 | **40** (hit area 48) |
| Text field | 52 | **48** |
| Habit row | card, min 64, with title, counter, members and buttons stacked | **60** |
| Space row on home (group, personal) | full card with ring and member row | **56 / 48** |
| Couple tile on home | same full card | **72** |
| Card padding | 16 | **12** (sheets 16) |
| Section gap | 24 | **16** |
| Row gap | 12 | **8** |

Type scale (Arabic and Latin share IBM Plex Sans Arabic; Arabic line heights are about 1.6, Latin about 1.4):

| Variant | Size / line (Arabic) | Size / line (Latin) | Today |
| --- | --- | --- | --- |
| `display` | 28 / 44 | 28 / 38 | 32 / 48 |
| `title` | 22 / 34 | 22 / 30 | 24 / 36 |
| `heading` | 17 / 28 | 17 / 24 | 18 / 28 |
| `body` | 15 / 25 | 15 / 22 | 16 / 26 |
| `caption` | 13 / 22 | 13 / 18 | 14 / 22 |
| `label` | 13 / 20 | 13 / 18 | 14 / 20 |

Minimum text size is 13dp. Respect the phone's font scale up to 1.3 (rows grow, no clipping). No `fontWeight` (use the font family, as today).

Radii: card 16, row 14, button 12, chip pill, sheet 24, avatar circle. Spacing steps: 4, 8, 12, 16, 24 (12 is new; 32 and 64 are kept only for page-level gaps). Elevation: light mode `low` only (soft warm shadow, colour `#2B211B` at 6%); dark mode uses 1dp borders, as today.

### 5.3 Backgrounds and surfaces

- The space background fills the screen behind the status bar. The content sheet is a `surface` layer with 24dp top radius; photos get a 30% dark gradient at the top so avatars and names stay readable.
- Defaults per type (section 3). The owner-chosen colour or photo overrides them.
- Home has no photos; it uses `background` plus the type accent on tiles.

### 5.4 Motion and loading

- Durations as today: 120 press, 200 state change, 350 entrance, 600 ring.
- Tap on a check: circle fills and scales 1.0 to 1.08 to 1.0 in 200ms. No bounce otherwise.
- Partner finishes (seen live): their avatar ring completes and the avatar pulses once (350ms, 3% scale). No sound, no banner.
- Both finish a habit: the row gets the soft tint and a small flame-spark on the together counter. Confetti only at streak milestones 7, 30, 100, 365 (as DESIGN.md).
- Reduced motion: no scale, no pulse; the state changes with a crossfade.
- **Skeletons** (R10, QA #23): every screen that loads shows a skeleton with **the same sizes as the real content** (home: 1 couple tile + 3 rows; space: avatars, strip, 4 rows; form: fields). Shimmer is a 1.2s opacity pulse between `surfaceSoft` and `border`; static under reduced motion. Keep the previous data on screen while refreshing instead of blanking. The caching plan itself is story D1 (MA3-267), not this brief.

## 6. Copy tone

### Rules

1. **Talk to people, not about records.** Say "you and Sara", not "members". Say "habit" or "little routine", not "task" (the word *task* is the strongest tasks-app signal; the code still has `space.card.noTasks`).
2. **Short and kind.** One idea per sentence. No exclamation marks except for real celebrations.
3. **Never blame.** A missed day "slipped by"; the next step is "start again together".
4. **Match the space type** (section 3): dual forms for couples in Arabic, plural for groups, singular for personal.
5. **Arabic:** simple standard Arabic that an Egyptian reader hears as natural. Short sentences, common words, and the occasional everyday word that is already understood everywhere (the app already uses «خلّصها»). No heavy classical words, no ornamental rhymes. Keep the Islamic greetings that exist («بارك الله فيكم») only where they are used today (finished everything), not elsewhere.
6. **English:** plain, friendly, contractions allowed ("you're", "let's"), no jargon ("tasks", "members", "owner", "manage").
7. **Numbers and plurals** keep following I18N.md (`formatNumber`, plural objects). Arabic dual forms already exist for days and sections.
8. **Both language files change together** (I18N.md rule); R14 changes the words, not the keys.

> R14 shipped: see [COPY_DECISIONS.md](COPY_DECISIONS.md) for the final wording, the rules applied and the Arabic strings that need a native reader.

### Before and after (from the real strings)

Keys are in `src/i18n/ar.ts` and `en.ts`. "After" is a proposal for R14; the owner or a native reviewer can change it (Q8).

| Key | Before (ar / en) | After (ar / en) | Why |
| --- | --- | --- | --- |
| `space.card.noTasks` | لا توجد مهام بعد / No tasks yet | لسه ما أضفتم شيئًا / Nothing here yet, add your first habit | "tasks"; invites an action |
| `todayUi.emptyTitle` | لا توجد عادات بعد / No habits yet | يومكم ينتظر أول عادة / Your day is ready for a first habit | Warm, not a database message |
| `habitCard.markDone` | علّم كمنجز / Mark as done | تمّت / Done | Shorter; one tap, not a form |
| `habitCard.notStarted` | لم يبدأ بعد / Not started yet | في الطريق / On the way | Partner state, no judgement |
| `habitCard.togetherMany` | ✓ أنجزتموها معًا / ✓ Done together | ✓ معًا / ✓ Together | Compact; the tint says the rest |
| `today.together` | أنجزتم معًا {done} من {total} / {done} of {total} done together | {done} من {total} معًا اليوم / {done} of {total} together today | Reads as a status, not a report |
| `homeR4.summary` | {done} من {total} أنجزتموها / {done} of {total} done together | {done} من {total} اليوم / {done} of {total} today | The home line has no "together" claim (see QA #5) |
| `homeR4.sectionTitle` | مساحاتك / Your spaces | بيوتكم / Your spaces (grouped: «لنا نحن الاثنين», «لمّتنا», «لي وحدي» / "Just us", "Our circles", "Just me") | Groups by type become the headings |
| `space.type.couple` | ثنائية / Couple | لنا نحن الاثنين / Just the two of us | The type name is a feeling |
| `space.type.group.desc` | حتى {count} أشخاص / Up to {count} people | العيلة والأصحاب، حتى {count} / Family and friends, up to {count} | Names who it is for |
| `space.card.invite` | دعوة أعضاء / Invite members | ادعُ شريكك / Invite your partner (couple); ادعُ أحبّاءك / Invite your people (group) | "members" is management language |
| `settings.title` | إعدادات المساحة / Space settings | عن هذه المساحة / About this space | Not a control panel |
| `settings.leave` | الخروج من المساحة / Leave the space | مغادرة المساحة / Leave this space (couple confirm: "Leaving ends your shared routine. Are you sure?") | Honest, calm |
| `todayUi.weekLabel` | آخر ٧ أيام / Last 7 days | هذا الأسبوع / This week | Less like a report |
| `todayUi.dayState.missed` | {day}: لم يكتمل / {day}: not finished | {day}: فاتت {count} / {day}: {count} slipped by | No blame |
| `homeR4.emptyMessage` | أنشئ مساحة لعاداتك، أو ادعُ شريكك وأصدقاءك لتكملوا الروتين معًا. / Create a space for your habits, or invite your partner and friends to keep the routine together. | ابدأوا روتينًا صغيرًا معًا، أنت وشريكك أو أصحابك. / Start a small routine together: you and your partner, or your friends. | One idea, warmer |
| `home.signOut` | تسجيل الخروج / Sign out | (moves to Profile, unchanged wording) | Placement is the fix |
| `checkin.err.generic` | تعذّر حفظ التقدم… أعدنا آخر حالة محفوظة / Could not save your progress. We restored the last saved state. | لم نستطع حفظ ذلك الآن، حاول مرة أخرى / We couldn't save that. Try again in a moment. | Errors in human words |
| `common.you` / partner | You / Member | أنت / شريكك (or the private nickname) | The partner is a person |

Greeting by time of day (new, general knowledge pattern, not sourced): morning «صباح الخير يا {name}», evening «مساء الخير يا {name}»; English "Good morning, {name}". The word «يا» is plain standard Arabic and reads warmly.

## 7. Acceptance checklist (for the owner)

The brief is approved when the owner agrees with each line. "Yes with changes" is fine; list the changes.

- [ ] Audience and tone: couples first, then friends and family; never a tasks tool.
- [ ] Three space types with their own mood (section 3), especially: Couple has no members list and shows two faces.
- [ ] Home structure (4.1): grouped by type, collapsible, new/join under one [+] and a text row, no sign out.
- [ ] Couple screen (4.2): whole-screen background, habit row shows only my control and the partner's face with state and time, detail on tap.
- [ ] Missed-days sheet from the 7-day strip (4.2), read-only for now.
- [ ] Member sheet with a private nickname (4.5), nicknames removed from the profile.
- [ ] Group screen (4.3): avatar stack, details on tap.
- [ ] Add-habit form (4.4): sticky Add, section chips with inline add, clock chip, day chips, typeable minutes, 12h/24h setting.
- [ ] Profile (4.6): appearance, language, time format, sign out at the bottom.
- [ ] Palette (5.1): keep teal and sand, add rose for couples; light and dark both approved on the mockup.
- [ ] Size scale (5.2): 40dp buttons, 60dp habit rows, 12dp card padding, 15dp body.
- [ ] Motion and skeletons (5.4).
- [ ] Copy rules and the before/after table (section 6), pending a native reviewer.
- [ ] The open questions below are answered or accepted as recommended.

## 8. Open questions for the owner

| # | Question | Recommended answer |
| --- | --- | --- |
| Q1 | Which "Love Canvas" is the reference? The searches found three apps with that name (iOS drawing app, Android widget app, a turn-based drawing app). Which screens do you like: the drawing, the widgets, or the look? | Treat the reference as "the warm two-person feel". If you can send one screenshot of the screen you like most, R10 will match it. |
| Q2 | Should the Couple space mention a "days together" counter based on a start date (relationship day counter, as most couples apps do), or only our habit streak? | Habit streak only now ("12 days together"); the relationship date comes with special dates (phase 2). |
| Q3 | Do you want a rose accent for couples, gold for groups, blue for personal? | Yes. Teal stays the brand and the check colour; the accents tint only backgrounds and tiles. |
| Q4 | Default background for a new Couple space: soft rose gradient, or plain cream until the couple picks one? | Soft rose gradient (it is the first thing that says "this is different"). |
| Q5 | Home: tabs (Couple / Group / Personal) or one scrolling page with collapsible groups? | One page with collapsible groups. Tabs hide spaces and most people have one to four. |
| Q6 | Missed-days view: read-only, or may we fix yesterday (mark a habit done late)? | Read-only in R12. Editing the past breaks "the day is the phone's local day" and the streak; revisit later with a limit (for example yesterday only). |
| Q7 | Habit tap behaviour: tap the circle to check, tap the row for details. Counter habits: tap adds one, long press opens the counter. OK? | Yes. Matches the large-circle pattern seen in Streaks. |
| Q8 | Arabic style: standard Arabic with a few everyday words (the «لسه» in the table is the most colloquial one), or fully standard? | Mostly standard, with at most one or two everyday words per screen, and a native read before R14 ships. |
| Q9 | Grace for missed days (a "rest day" that keeps the streak), as in Duolingo's Streak Freeze? | Not now. Note it as an idea after R14, given the no-shame rule. |
| Q10 | Bottom tab bar (Home, Spaces, Profile)? | No. Home plus the profile avatar is enough for a few screens; a tab bar adds the Slack feel. |
| Q11 | Time format default: follow the phone, with 12h/24h setting in the profile? | Yes, as in QA #10. |
| Q12 | Group size limit stays as today (`max_members` in the database)? | Yes, no change in this redesign. |

## 9. After approval

1. Owner answers Q1 to Q12 and ticks section 7 (on MA3-260; move it to Done).
2. R10 (MA3-261) implements section 5 and updates [DESIGN.md](DESIGN.md) and `theme.ts`.
3. R11, R13 follow in Sprint 7; R12, R14 in Sprint 8 (QA_TRIAGE.md section G). R15 (RTL audit) does not depend on this brief.
4. Each story re-checks its screens against this file and the mockup, on a phone, in Arabic and English, light and dark.
