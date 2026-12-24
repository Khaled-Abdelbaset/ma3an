# External services setup

Everything outside this repository that the app depends on, how it was configured, and how to rebuild it. No secrets are stored here: keys live in `.env` (git-ignored), EAS environment variables and the provider dashboards.

## Overview

| Service | Used for | Identifier |
| --- | --- | --- |
| Supabase | Database, auth, realtime, storage, Edge Functions | project ref `ezbkgecmtqirulkgacak`, region `eu-central-1` |
| Google Cloud (Auth Platform) | Google sign-in OAuth clients | project `ma3an-903ba` |
| Firebase | Android push (FCM), linked to EAS | project `ma3an-903ba` (same project as Google Cloud) |
| Expo / EAS | Builds and build-time environment variables | `@khaled-abdelbaset/ma3an` |

Android package name: `com.khaled.ma3an`. The package name cannot change after the first release.

## Supabase

- Free plan. Free projects pause after a period of inactivity; daily use keeps the project active.
- Auth settings:
  - Google provider enabled. **Client IDs** lists the Web client ID first, then the Android client ID, separated by a comma. The Web client secret is set in the dashboard only.
  - Email provider enabled with **Confirm email turned off** for the MVP.
  - "Skip nonce checks" stays off. If native Google sign-in on Android fails with a nonce error, revisit this setting.
- The database schema is managed only through migrations in `supabase/migrations` (see `docs/DATABASE.md`). Never edit the live database by hand.

## Google Cloud OAuth

Consent screen: app name `ma3an`, audience **External**, publishing status **Testing**. In testing mode only listed test users can sign in. Add every tester under *Google Auth Platform → Audience → Test users* (up to 100) until the app is published.

| Client | Type | Purpose |
| --- | --- | --- |
| `ma3an web` | Web application | Supabase Google provider. Redirect URI: `https://ezbkgecmtqirulkgacak.supabase.co/auth/v1/callback`. Its ID is `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. |
| `ma3an android dev` | Android | Native sign-in for builds signed with the EAS keystore. Package `com.khaled.ma3an`, SHA-1 `89:3D:F1:13:3B:89:0B:59:AC:D8:22:8D:29:FE:C6:16:B3:60:15:1C`. |

The web client secret is shown only once at creation. If it is lost, add a new secret on the client's page and update it in Supabase.

A Play Store release (phase 2, P10) is signed with Play's app signing key, which has a different SHA-1. Add a second Android client with that fingerprint when the time comes.

## Firebase

- Android app `com.khaled.ma3an` is registered in the project. The EAS keystore SHA-1 above is added to it.
- Gemini in Firebase and Google Analytics were switched off when the project was created (no analytics in the MVP).
- `google-services.json` is downloaded from *Project settings → Your apps* and must never be committed (it is in `.gitignore`).
- Push (story F20) still needs a Google service account key for **FCM V1**, uploaded with `npx eas-cli credentials --platform android`. The legacy FCM key is not used. Download a fresh `google-services.json` before wiring push.

## Expo / EAS

- Project linked with `eas init`. Account: `khaled-abdelbaset` (personal).
- Build profiles in `eas.json`: `development` (dev client, internal APK) and `apk` (internal APK).
- The Android keystore is generated and stored by EAS. View its fingerprints with `npx.cmd eas-cli credentials --platform android` (use `npx.cmd` on Windows PowerShell if script execution is blocked). Do not delete or regenerate it: the SHA-1 registered in Google Cloud and Firebase would stop matching.
- Environment variables set in EAS for `development`, `preview` and `production`: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. They are public by design (inlined into the app bundle). Never put a service-role key in any `EXPO_PUBLIC_` variable.
- Google sign-in and push do not run in Expo Go; use the development build.

## Local development

```bash
npm install                                      # also enables the git hooks
cp .env.example .env                             # then fill in the three values
npx expo start --dev-client                      # run against the installed dev build
eas build --profile development --platform android
```

`.env` values come from: Supabase → Project Settings → API (URL and anon key) and Google Cloud → Clients → `ma3an web` (client ID).

## Rebuilding from scratch

1. Create a Supabase project and run the migrations.
2. Create the Firebase project and register the Android app with the package name.
3. Create the consent screen, the Web client (with the Supabase callback URI) and the Android client (with the EAS keystore SHA-1).
4. Enable Google in Supabase with both client IDs and the web client secret.
5. Run `eas init`, then set the three environment variables in EAS and in `.env`.
6. Build the development client and install it on a phone.

## Notifications (F19, F20)

- **Reminders (F19)** are local notifications scheduled on each phone from the synced habits (`src/features/reminders`). No server or key is involved.
- **New-habit push (F20)**: the trigger `on_habit_created_notify` (migration `add_new_habit_push_trigger`) calls the Edge Function `notify-new-habit` through `pg_net`, which sends through the Expo push service. The function is deployed with `verify_jwt = false` because the database calls it without a token; it never trusts the request body (it reads the habit itself, only for habits created in the last two minutes, once per habit). It needs no secret of its own: Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Android delivery needs the FCM V1 key uploaded to Expo and `GOOGLE_SERVICES_JSON` as an EAS file variable (see above). If the Expo project enables "enhanced push security", the function must send an access token (`Authorization: Bearer`) from a Supabase secret named `EXPO_ACCESS_TOKEN`; it does not today.
- Deploy: `supabase functions deploy notify-new-habit --no-verify-jwt`.
- **Pings (MA3-183)**: the trigger `on_ping_created_notify` calls `notify-ping` the same way. Deploy it with `supabase functions deploy notify-ping --no-verify-jwt`.
- **Status (MA3-322)**: the trigger `on_status_created_notify` calls `notify-status` the same way. Deploy it with `supabase functions deploy notify-status --no-verify-jwt`.
