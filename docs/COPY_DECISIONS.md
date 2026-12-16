# Warm copy decisions (R14, MA3-265)

This pass rewrote the words only. No key, placeholder, layout or logic changed. It follows the tone rules in [DESIGN_BRIEF_COUPLE.md](DESIGN_BRIEF_COUPLE.md) section 6 (the owner approved them). About 140 values changed in both `src/i18n/ar.ts` and `src/i18n/en.ts`; the rest already read warmly after the R10 to R13 redesigns.

## Rules that were applied

1. **No task-app words** in titles, buttons, empty states, errors, confirmations, settings, privacy and notification text: no "task", "member(s)", "owner", "manage", "permission", "invalid data", "Add task". "Done" stays only where it is a single honest tap label (`habitCard.markDone`, as the brief's row says).
2. **Say people, not records.** "members" became "people" or "who's here" (`من معنا`); the space owner became "who started this space" (`من بدأ المساحة`); "Invite members" became "Invite your people".
3. **Errors speak as "we", never blame the person.** English "Could not X" became "We couldn't X". Arabic uses «لم نستطع…» on the screens people see most (saving progress, sign-in, loading) and keeps the neutral «تعذّر…» for rare, small failures.
4. **A missed day "slipped by"; a day off "rests".** Habits not scheduled today "rest" (`تستريح`, "is resting") instead of "is not scheduled".
5. **Space types are feelings** (the same words the home headings use): Couple «لنا نحن الاثنين» / "Just the two of us", Group «لمّتنا» / "Our circle", Personal «لي وحدي» / "Just me".
6. **Strings that are shared by all space types stay neutral** (plural «أنتم» form in Arabic, "you" in English). No new keys were added. Couple-only wording lives in the keys that already exist for it (`spaceR12.invitePartner`, `homeR5.status.waiting`, `homeR5.coupleWith`). The brief's "couple leave confirm" would need a new key (`settings.leave.member` per type); left out on purpose, see follow-ups.
7. **Arabic:** standard Arabic, short, with at most one everyday word per screen: «لسه» (`space.card.noTasks`, not shown today), «العيلة» (`space.type.group.desc`), «خلّصها» (already existed), «تمام» (`common.done`). Islamic greeting «بارك الله فيكم» stays only on "everything finished".
8. **English:** plain and warm, contractions allowed, no slang.
9. **Pronouns for Arabic singular verbs** use the masculine-neutral imperative already used across the app (اضغط، اكتب); no new gendered forms were introduced.
10. **Mixed text:** placeholders and numbers were not touched, so numbers still go through `formatNumber` (Arabic-Indic digits in Arabic). `Google` stays Latin inside Arabic sentences; the app name is «معًا» in Arabic and `Ma3an` in English.

## Before and after (the 19 rows from the brief, as shipped)

| Key | Before (ar / en) | After (ar / en) |
| --- | --- | --- |
| `space.card.noTasks` | لا توجد مهام بعد / No tasks yet | لسه ما أضفتم شيئًا / Nothing here yet. Add your first habit. |
| `todayUi.emptyTitle` | لا توجد عادات بعد / No habits yet | يومكم ينتظر أول عادة / Your day is ready for a first habit |
| `habitCard.markDone` | علّم كمنجز / Mark as done | تمّت / Done |
| `habitCard.notStarted` | لم يبدأ بعد / Not started yet | في الطريق / On the way |
| `habitCard.togetherMany` | ✓ أنجزتموها معًا / ✓ Done together | ✓ معًا / ✓ Together |
| `today.together` | أنجزتم معًا {done} من {total} / {done} of {total} done together | {done} من {total} معًا اليوم / {done} of {total} together today |
| `homeR4.summary` | {done} من {total} أنجزتموها / … done together | {done} من {total} اليوم / {done} of {total} today |
| `homeR4.sectionTitle` | مساحاتك / Your spaces | بيوتكم / Your spaces |
| `space.type.couple` | ثنائية / Couple | لنا نحن الاثنين / Just the two of us |
| `space.type.group.desc` | حتى {count} أشخاص / Up to {count} people | العيلة والأصحاب، حتى {count} / Family and friends, up to {count} |
| `space.card.invite` | دعوة أعضاء / Invite members | ادعُ أحبّاءك / Invite your people (the partner variant already exists as `spaceR12.invitePartner`) |
| `settings.title` | إعدادات المساحة / Space settings | عن هذه المساحة / About this space |
| `settings.leave` | الخروج من المساحة / Leave the space | مغادرة المساحة / Leave this space |
| `todayUi.weekLabel` | آخر ٧ أيام / Last 7 days | هذا الأسبوع / This week |
| `todayUi.dayState.missed` | {day}: لم يكتمل / not finished | {day}: فاتت بعض العادات / a few slipped by (the screen reader gets no count in this key; the count lives in `spaceR12.missedTitle`) |
| `homeR4.emptyMessage` | أنشئ مساحة لعاداتك… / Create a space for your habits… | ابدأوا روتينًا صغيرًا معًا، أنت وشريكك أو أصحابك. / Start a small routine together: you and your partner, or your friends. |
| `home.signOut` | تسجيل الخروج / Sign out | unchanged (it lives in the profile) |
| `checkin.err.generic` | تعذّر حفظ التقدم… / Could not save your progress… | لم نستطع حفظ ذلك الآن، حاول مرة أخرى / We couldn't save that. Try again in a moment. |
| `common.member` | عضو / Member | شخص / Someone (the fallback when a person has no name) |

## Notification text on the phone

- **Local reminder** (`reminders.notificationBody`, channel `reminders.channelName`): the title stays the habit's own title; the body is now «تذكير لطيف من «{space}»» / `A gentle reminder from "{space}"`. The channel is «تذكيرات لطيفة» / "Gentle reminders". The text still holds no person's name (privacy rule in `plan.ts`).
- **Permission prompt** (`reminders.permissionTitle/Message`): "Want a gentle nudge?" instead of "Keep you posted?".
- **Server push** (`supabase/functions/notify-new-habit/message.ts`) is **not** changed here; another session owns it. Proposed replacements:
  - Body ar `${adder} ضاف: ${habit}` is ungrammatical and reads like a log line. Proposed: `{adder} أضاف عادة جديدة: {habit}` (use the dual/plural neutral «أضاف»).
  - Body en `{adder} added: {habit}` becomes `{adder} added a new habit: {habit}`.
  - Fallback name ar «أحد الأعضاء» becomes «شخص من مساحتك»; en "A member" becomes "Someone in your space".
  - Title stays the space title.

## Arabic strings that need a native reader's check

These are the places where I picked the register or a word by judgement. A native Egyptian reader should confirm them before release.

| Key | Arabic now | What to check |
| --- | --- | --- |
| `space.card.noTasks` | لسه ما أضفتم شيئًا | The one colloquial word («لسه»). Not shown anywhere today. |
| `space.type.group.desc` | العيلة والأصحاب، حتى {count} | «العيلة» is everyday; fine next to «لمّتنا»? |
| `common.done` | تمام | Used for the dismiss buttons on the invite and time-picker screens. |
| `habitCard.notStarted` | في الطريق | Partner state; check it reads as "not yet" and not "arriving". |
| `settings.members`, `spaceR12.members` | من معنا | "Who's here" as a section title. |
| `settings.owner`, `forms.settings.ownerBadge` | من بدأ المساحة / بدأها | Replaces «المالك». The badge sits beside a person's name. |
| `scheduleP4.resting` (all six forms), `spaceR12.notDueToday` | تستريح / عادتان تستريحان / تستريح اليوم | Habits "rest" on days off; check the dual and the plural agreement. |
| `habitCard.doneWaiting` | ✓ أتممتها، وشريكك ينضم إليك من الغد | Meaning kept: the partner's day starts tomorrow. |
| `spaceR12.finishedState`, `spaceR12.slippedState` | أتمّها / لم يُتمّها بعد | Read aloud after the partner's name: «سارة: لم يُتمّها بعد» (masculine verb form; check for a woman's name). |
| `reminders.notificationBody` | تذكير لطيف من «{space}» | The text people see on the lock screen. |
| `reminders.permissionTitle` | نذكّرك بلطف؟ | Masculine singular question. |
| `space.err.personalSpace`, `invite.personal` | مساحة «لي وحدي» لا يدخلها غير صاحبها / لا تحتاج إلى دعوات | Uses the type's new name inside quotes. |
| `forms.dangerZone` | لا يمكن التراجع عنها | New section heading for delete actions. |
| `error.network`, `checkin.err.*` | لا نستطيع الاتصال بالإنترنت الآن… | «نستطيع / لم نستطع» as the app's voice. |
| `todayUi.checkTodo` | {title}. اضغط عندما تُتمّها | Screen-reader label for the check circle. |

## Not changed, on purpose

- `src/app/(app)/design.tsx` (developer design gallery) holds Arabic literals that are samples, not product text.
- `language.ar` / `language.en` language names.
- Dhikr presets (`preset.*`) and Islamic phrases.
- `auth.google` and other brand names.

## Follow-ups (not done here)

- Couple-specific leave warning ("Leaving ends your shared routine…") needs a per-type variant of `settings.leave.member`; adding it means one new key and a small helper with tests. Left for the owner's decision because another session is appending keys.
- The server push strings above.
