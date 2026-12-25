# Google Drive backup: what the owner sets up

The app signs in to Google and keeps its backup in a hidden folder of the person's own Drive
(scope `https://www.googleapis.com/auth/drive.appdata`). It cannot see their other files.

These steps are done once, in the Google Cloud project that already runs Google sign-in (the
project named in [SETUP.md](SETUP.md)). No new key or client secret is needed, nothing goes into
the repository, and no new APK is needed for the console steps.

Menu names were checked against Google's help pages on 2026-12-25. Google moves them sometimes.

## 1. Turn on the Drive API

1. Open <https://console.cloud.google.com/flows/enableapi?apiid=drive.googleapis.com>.
2. At the top, check that the selected project is the app's project.
3. Press **Enable**.

Without this, connecting works but the screen says it could not talk to Google Drive.

## 2. Add the Drive permission to the consent screen

1. Open **Google Auth Platform → Data Access** (<https://console.developers.google.com/auth/scopes>).
2. Press **Add or remove scopes**.
3. Find `.../auth/drive.appdata` and tick it. If it is not listed, paste
   `https://www.googleapis.com/auth/drive.appdata` into **Manually add scopes**.
4. Press **Update**, then **Save**.
5. Check that it appears under **non-sensitive** scopes. Do not add any other Drive scope: the
   wider ones need Google's review.

## 3. Publish the consent screen

The project's publishing status is **Testing**. With the Drive permission, Testing has two limits:

- only the accounts listed as test users can connect, and
- the permission ends after **7 days**, so each person would have to connect again every week.

To remove them:

1. Open **Google Auth Platform → Branding** (<https://console.developers.google.com/auth/branding>)
   and fill in the app name, the user support email and the developer contact email.
2. Open **Google Auth Platform → Audience**.
3. Press **Publish app** and confirm, so the status reads **In production**.

`drive.appdata` is a non-sensitive permission, so it needs no permission review and no video.
Showing the app's **name and logo** on Google's screen is a separate, optional brand check: it
needs a home page and a privacy policy on a domain you own. Without it, Google may show less about
the app on that screen. If the console asks for anything more when you publish, read it before
accepting.

To stay in Testing for now, add both phones' Google accounts under **Audience → Test users** and
expect to connect again after a week.

## 4. Check the Android client and its SHA-1

Google recognises the installed app by its package name and the fingerprint of the key that signed
it. Google sign-in already works, so this should need no change.

1. In a terminal, in the project folder:

   ```powershell
   npx.cmd eas-cli credentials --platform android
   ```

   Choose the build profile (`apk`). Read the **SHA1 Fingerprint** of the keystore, then leave the
   menu. Do not choose anything that downloads, changes or removes the keystore.

2. Open **Google Auth Platform → Clients** (<https://console.developers.google.com/auth/clients>).
3. Open the **Android** client. Package name must be `com.khaled.ma3an`, and its SHA-1 must equal
   the one from step 1.
4. Only if no Android client matches: **Create client → Android**, with that package name and SHA-1.

A build signed with a different key (a local debug build, or a later Play Store release) needs its
own Android client with its own SHA-1.

## 5. Build a new APK

Backup needs native pieces that an older APK does not have: encryption, the background task and
the network check.

## 6. Prove it on real phones

1. **Profile → Backup → Connect Google Drive**, then choose a password.
2. Press **Back up now** on Wi-Fi. A date and size appear.
3. Close the app, open it: still connected, same date. Sign out and in again: still connected.
4. On mobile data, **Back up now** asks first.
5. On a clean install (or a second phone), sign in, connect the same Google account, type the
   password under **Restore**. Old messages, photos and voice notes show, and the partner sees no
   "new phone" notice. A wrong password says so.
6. Cancel a long backup, and switch off the internet during one: the old date stays.
7. Note how long saving the password takes (Argon2id, 64 MiB).
8. Set **Daily**, leave the app closed for two days, and check whether the date moved. If it does
   not, automatic backup only runs when the app is opened, and the screen and the privacy text
   must say so.

If Connect fails at once on a build that signs in with Google normally, check step 2. If Google
sign-in also fails, check step 4.

## Good to know

- Signing out of the app keeps the Drive account connected and the backup in Drive.
- A forgotten password cannot be recovered: delete the backup and start a new one.
- The person can delete the hidden data themselves in Drive: **Settings → Manage apps**. It cannot
  be restored after that.
- The backup counts towards the person's own Google storage.

## For developers

`src/features/backup/api.ts` is the only place that talks to Google's library. It uses the Google
Sign-In library the app already has (`@react-native-google-signin/google-signin`). Google calls the
Android SDK behind it outdated and recommends `AuthorizationClient`; moving to it needs native code
and a new build, and should happen before the library stops working.

The format is in `format.ts`; the order of a backup and a restore in `engine.ts`. A restore adds
to what is on the phone rather than replacing it, so newer messages are not lost. Not in a backup:
secret messages, photo stickers, and anything that lives only on the server (stars, reactions,
dates, the drawing board).
