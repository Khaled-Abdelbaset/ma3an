# Native dev-build batch #1 (MA3-165, X2)

One new development build carries every native module the next expansion releases need, so we never rebuild per feature. This file records what is in the batch, what was left out and why, how to build on Windows, and what to test.

## Already in the current build (no change)

`react-native-reanimated` 4.7.1, `react-native-worklets` 0.13.0 and `react-native-gesture-handler` ~3.3.0 are already installed. `babel-preset-expo` (used by SDK 58, no `babel.config.js` in the repo) wires the worklets plugin automatically, so no Babel change is needed. `expo-image-picker` is also already there.

## Added

| Package | Version | Needed by | Config plugin | Size / perf cost | Risk |
| --- | --- | --- | --- | --- | --- |
| `expo-haptics` | ~58.0.8 | X3 haptic tokens; misbaha moves from `Vibration` to haptics (MO8) | none | negligible (~tens of KB) | Low. Some devices have weak motors; keep a settings switch |
| `expo-audio` | ~58.0.12 | UI sounds (MO11), voice notes (SM4) | `expo-audio` in `app.json` with `microphonePermission`; adds `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS` to the manifest | small native lib; no cost until a sound plays | Medium. Adding `RECORD_AUDIO` means the Play data-safety form and privacy policy must mention voice notes before release (see X13). Needs peer `expo-asset` |
| `expo-asset` | ~58.0.21 | Required peer of `expo-audio` (expo-doctor fails without it); loads bundled sounds and Lottie files | none | negligible | Low |
| `expo-screen-capture` | ~58.0.6 | Secret messages (SM2, M10): `FLAG_SECURE` blocks screenshots and recording | none needed on Android | negligible | Low. Only blocks screenshots on this phone; another phone can still photograph the screen (UI must say so) |
| `lottie-react-native` | ~7.5.0 (installs 7.5.2) | Stickers, envelope, checkmark, confetti (MO2, MO6, MO7) | none | ~0.5 MB package, small native part; each playing animation costs CPU | Medium. Peer `react-native >= 0.84` and `react >= 19.2` are met (0.88.2, 19.3.0). Do not put many animated Lotties in long lists: play once, rest on a poster frame |
| `@shopify/react-native-skia` | 2.14.0 | Ambient effects (MO3), misbaha beads and ring (MO8), drawing canvas | none | **Largest.** Adds several MB per ABI to the APK (to be measured, see below) | Medium. Peers `react-native-reanimated >= 4.0` and `react-native-worklets >= 0.7` are met (4.7.1, 0.13.0), `react-native >= 0.78`. Blur is expensive on weak GPUs: one animated canvas at a time, 60 particle cap |

`npx expo install` picked the SDK 58 compatible versions; `npx expo install --check` reports "Dependencies are up to date".

## Added for photo stickers (MA3-249, 2026-12-23): needs a new development build

| What | Version | Where | Cost | Risk |
| --- | --- | --- | --- | --- |
| Local Expo module `modules/sticker-maker` (Kotlin: cut-out, white outline, WebP) | own code | autolinked | negligible | Kotlin compiles (`:sticker-maker:compileDebugKotlin`, 2026-12-23); not run on a phone, full APK not built |
| `com.google.android.gms:play-services-mlkit-subject-segmentation` | 16.0.0-beta1 | module `build.gradle` | about 200 KB; the model is downloaded by Google Play services | Beta API; needs Play services; sends usage metrics (in the privacy policy) |
| `com.google.android.gms:play-services-base` | 18.5.0 | module `build.gradle` | already used by Firebase and Google sign-in | Low |
| Config plugin `modules/sticker-maker/app.plugin.js` | | `app.json` | adds the `com.google.mlkit.vision.DEPENDENCIES` meta-data | Low |
| Permission `ACCESS_NETWORK_STATE` | | module manifest | none | Low |

Added 2026-12-24 (keyboard stickers, same module): `KeyboardImages.kt` and `androidx.core:core` (already part of React Native). Kotlin compiles (`:sticker-maker:compileDebugKotlin`, 2026-12-24); not run on a phone. Needs a new build; in an older one the chat box takes text only.

No EAS build was started for this. Until a new build is installed, the app hides "make a sticker"; bundled stickers and receiving photo stickers work in the old build.

Test after the build: first use downloads the model with progress (needs internet), cut-out of a person, a pet and an object, "use the whole photo", offline first use, size of the result.

## Added for the couple's own sounds (MA3-11, 2026-12-24): needs a new build

| Package | Version | Needed by | Config plugin | Cost | Risk |
| --- | --- | --- | --- | --- | --- |
| `expo-document-picker` | ~58.0.5 | Choosing an audio file from the phone (`src/features/room/sounds/pick-sound.ts`) | none needed on Android | negligible | Low. Opens Android's own file picker, so no storage permission. Loaded on use: a build without it still opens the Room and only says that the sound could not be opened |
| `expo-sqlite` | ~58.0.20 | The Room saved on the phone (PB2, `ROOM_STORAGE.md`) | none | about 1 MB | Low. Loaded on use: a build without it reads the Room from the server as before |

## Added for the phone keys (MA3-322, PB3, 2026-12-25): needs a new build

| Package | Version | Needed by | Config plugin | Cost | Risk |
| --- | --- | --- | --- | --- | --- |
| `react-native-quick-crypto` | ^1.1.12 | X25519, HKDF, AES-GCM, PBKDF2, Argon2id (`src/features/crypto/primitives.ts`) | `react-native-quick-crypto` (does nothing on Android without sodium) | Native OpenSSL; size not measured | **Not proven with Expo SDK 58.** Native code: check the build does not run out of memory |
| `react-native-nitro-modules` | ^0.37.2 | Required by the above (0.36 or newer for React Native 0.88) | none | small | Same |
| `react-native-quick-base64` | ^3.0.3 | Required by the above | none | small | Low |
| `expo-secure-store` | ~58.0.4 | The private keys, in the Android Keystore | `expo-secure-store` | negligible | Low |

The app loads all four only when present, so an older build still runs without keys.

Test after the build: open the design screen (`/design`), press **Run** under "Crypto self-test" and
note the Argon2id time. Then two phones: the safety codes match; reinstall one and choose "Start
fresh"; the other shows that the partner is on a new phone.

## Added for notification sounds (MA3-322, V6-12, 2026-12-26): needs a new build

Local Expo module `modules/notification-sound` (Kotlin, own code, no new package, permission or
config plugin). It opens Android's notification sound picker and creates channels that play the
chosen sound; `expo-notifications` can only give a channel a sound bundled in the app. In an older
build the two rows in the profile are hidden.

Android fixes a channel's sound when it is created, so each sound has its own channel
(`message_v1__<tag>`). The tag is saved on the phone's push token (migration
`20270110000000_add_push_token_sounds.sql`), and the five push functions name that channel, so
pushes use the sound while the app is closed. Apply the migration and deploy the functions before
people choose a sound: without the migration the app keeps the old sound and says so; without the
functions a push shows on Android's fallback channel with the default sound.

Compiled with `kotlinc` outside Gradle only; no APK built, not run on a phone. Test on two phones:
choose an app sound and a different Room sound; message, ping, mood and habit pushes with the app
closed and open; a habit reminder and a special date reminder; "Same as the app"; Silent; a muted
channel stays muted after changing the sound; language change renames the channels.

## Left out (and why)

| Package | Why not |
| --- | --- |
| `expo-task-manager`, `expo-sensors` | The MA3-165 text lists them, but the docs tie them only to the alarm (data pushes that schedule alarms, shake-to-dismiss challenges C19/A19). The owner removed the alarm module, so no planned release needs them. Add them in a later batch if a story needs them |
| `react-native-svg` | Skia covers `ProgressRing` and drawings; avoids a second graphics stack. Added after all for the Room board (MA3-322, `docs/ROOM_PLAN.md`) since Skia was removed; needs a new dev build |
| `expo-localization` | `docs/I18N.md` already decided to read the locale through `Intl` |
| `react-native-reanimated` / gesture handler | Already installed |

## Checks run

- `npx expo-doctor`: 20/20 checks passed (after adding `expo-asset`).
- `npx expo install --check`: up to date.
- `tsc --noEmit`, `expo lint`, `prettier --check`, `jest` (271 tests): green.

## Not done in this story

- **Smoke screen under `/design`** (one Lottie, one Skia canvas, one haptic, one sound) is not built. It needs a Lottie file and a sound file, and no third-party asset may be added until X11 licences exist. Build it with self-made assets once MA3-174 is merged, or test with the first licensed asset.
- **APK size before/after** needs a real build, which the lead session runs. Record both sizes in the table below.

| Build | APK size | Date |
| --- | --- | --- |
| Before (current dev build) | _to fill_ | |
| After (this batch) | _to fill_ | |

Suggested budget: after-build dev APK no more than about 25 MB larger than before (Skia is most of it; a release build with ABI splits is smaller). Agree the final number with the owner after measuring.

## Build route on Windows

`eas build --local` is not supported on Windows. Options:

1. **EAS cloud (default):** `eas build --profile development --platform android`. The free plan has a monthly build quota, so batch changes and build once.
2. **`npx expo prebuild --platform android` + Android Studio / Gradle:** generates an `android/` folder (do not commit it unless we decide to go bare). Slower to set up, unlimited builds.
3. WSL for `eas build --local` is possible but untested here.

Do not change `eas.json`: the `development` profile already builds an APK dev client.

## What the next dev build must be tested for

1. App starts and the existing screens work (Reanimated, gestures, notifications, Google sign-in, image picker).
2. Haptic: `Haptics.impactAsync` fires on a real phone.
3. Sound: a short clip plays with `expo-audio`; microphone permission prompt appears when recording starts.
4. Lottie: one animation plays once and stops; reduced motion shows the poster frame.
5. Skia: a `Canvas` draws and animates with a Reanimated shared value, without a crash on a mid-range phone.
6. `usePreventScreenCapture` blocks a screenshot on the secret-message screen.
7. APK size recorded and compared with the budget.

## Skia removed from the dev build (2026-12-16)

Two EAS development builds failed with "Gradle build daemon disappeared unexpectedly": the build worker ran out of memory while compiling native code (first with four ABIs, then still with arm64 only). The last build that passed was before `@shopify/react-native-skia` was added. Nothing in the app uses Skia yet (its first users are the ambient effects, misbaha beads and the drawing canvas, around Sprint 15-17), so it was removed from `package.json` to keep builds green.

To bring it back, add it again with `npx expo install @shopify/react-native-skia` in the story that first needs it, and build on a larger worker (an EAS `resourceClass: "large"` Android profile, if the plan allows) or locally with Android Studio. Check the build before merging that story.
