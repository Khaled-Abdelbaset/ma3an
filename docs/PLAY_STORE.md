# Play Store release checklist

Status: prepared, not submitted. Test the app on phones first (T5), then follow this list.

## What the user does (accounts, payments, credentials)

1. Create a Google Play Console developer account (one-time fee, identity verification).
2. Create the app in Play Console: name "Ma3an", default language Arabic, add English as a second language.
3. Host the privacy policy (`docs/PRIVACY_POLICY.md`) at a public URL (GitHub Pages or any page) and paste the URL in Play Console.
4. Fill in the store listing, content rating, data safety and target audience forms (answers below).
5. After the first upload: copy the Play app-signing SHA-1 (Play Console, App integrity) into the Google Cloud Android OAuth client, otherwise Google sign-in fails in the store build. Keep the existing EAS keystore SHA-1 there too.
6. A personal developer account created after Nov 2023 must run a closed test with at least 12 testers for 14 days before it can publish to production. The 2-week daily-use test fits this.

## Build

```powershell
npx.cmd eas-cli build --profile production --platform android
```

The `production` profile builds an app bundle (AAB) and raises the version code automatically (`autoIncrement`, remote version source). Upload the AAB to Internal testing first, then Closed testing.

## Known gaps before production

- **Account deletion.** Google Play requires apps that let people create an account to offer deletion inside the app and on a web page. Not built yet: needs an in-app "Delete my account" action and a Supabase function that deletes the user (their profile, memberships, nicknames, push tokens; handle spaces they own) and a public page with the same instructions.
- **Owner deletes a space** (F16): not built.
- **Android permissions.** The Expo template declares storage read/write permissions that the app does not need. Review the merged manifest and block the unused ones in `app.json` (`android.blockedPermissions`), because Play asks to justify each permission.
- **Launcher name.** `app.json` `name` is `ma3an`; decide the public name (Arabic "معًا" and/or "Ma3an").
- **Screenshots, feature graphic (1024x500), 512x512 icon.** Take screenshots from the redesigned app on a phone in both languages.

## Store listing text (draft)

Short description (max 80 characters):

- English: Shared daily routines and dhikr for couples, families and friends.
- Arabic: روتين يومي وأذكار مشتركة للأزواج والعائلة والأصدقاء.

Full description, English:

> Ma3an helps you keep a daily routine together. Create a space for yourself, as a couple, or with a group of up to 10 people. Add habits you check off with one tap, or counters like tasbih with a full-screen misbaha. See who finished what and when, build a streak together, get reminders at the time you choose, and be told when someone adds a new habit. Works in Arabic and English.

Full description, Arabic:

> معًا يساعدك على الالتزام بروتين يومي مع من تحب. أنشئ مساحة لنفسك أو لك ولشريكك أو لمجموعة حتى ١٠ أشخاص. أضف عادات تنجزها بلمسة، أو عدّادات مثل التسبيح بمسبحة بملء الشاشة. شاهد من أنجز ماذا ومتى، وابنوا سلسلة التزام مشتركة، واحصل على تذكير في الوقت الذي تختاره، وتنبيه عندما يضيف أحدهم عادة جديدة. يعمل بالعربية والإنجليزية.

Category: Lifestyle (or Productivity). Contains ads: no. In-app purchases: no.

## Data safety form (answers from how the app works)

| Data | Collected | Shared | Purpose | Notes |
| --- | --- | --- | --- | --- |
| Email address | Yes | No | Account management | Sign-in |
| Name | Yes | With members of your spaces | App functionality | Display name |
| User IDs | Yes | No | App functionality | Supabase user id |
| Other user-generated content | Yes | With members of your spaces | App functionality | Habits, nicknames, space titles and photos |
| App activity (check-ins, counts) | Yes | With members of your spaces | App functionality | |
| Device or other IDs | Yes | No | App functionality | Push token for notifications |
| Photos | Optional | With members of your spaces | App functionality | Space background; photos sent in a couple Room (end-to-end encrypted once both phones have the new version) |
| Messages | Yes | With the other member of the couple space | App functionality | Text, stickers, status and mood. End-to-end encrypted once both phones have the new version (status and mood once the Room has switched); older items stay readable by the server |
| Audio files | Optional | With the other member of the couple space | App functionality | Voice notes (2 minutes at most) and short sounds, recorded or chosen from the phone (30 seconds at most). Same encryption rule as messages |
| Location | **No** | n/a | n/a | Live location is backlog; update this table first if it is built |

- Data is encrypted in transit (HTTPS). Room content is also end-to-end encrypted as noted above. Do not describe the whole app as end-to-end encrypted: account details, metadata, pings and all of Tasks are not.
- Optional backup: a password-locked copy of the Room goes to the user's own Google Drive (`drive.appdata`). The developer cannot read or receive it.
- The server keeps delivered items until they are deleted (automatic removal is off). Do not claim otherwise.
- A link typed in a message may make the sender's phone visit that site for a preview.
- Users can request deletion (see "Account deletion" above).
- No data is sold, and no advertising or analytics SDK is included.
- Third parties that process data: Supabase (database and authentication, region eu-central-1), Google (sign-in; Drive, only for an optional backup into the user's own account; ML Kit metrics when a photo sticker is cut out), Expo and Google Firebase Cloud Messaging (push delivery).

## Content rating

Re-answer the questionnaire when the Room is released. Today's answer (before the Room): Everyone, no user-to-user free-text chat.

Once the Room exists the app contains **user-generated content**: private text, photo and voice messages between the two members of a couple space. There is no public posting, no public discovery and no stranger-to-stranger contact. Answer the user-interaction questions honestly ("users can interact", "shares user-generated content" within a private two-person space) and expect a rating higher than the habits-only app. Play expects a way to report or block: in a private two-person room "leave the space" is the planned answer; X15 (Play compliance) confirms what Play requires before the release. The Play release itself waits for testers (see [REQUIREMENTS.md](REQUIREMENTS.md) § Distribution and cost rule).
