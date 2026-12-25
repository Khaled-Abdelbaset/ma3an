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

## 5. Try it on a phone

1. Open the app, then **Profile → Backup → Connect Google Drive**.
2. Pick an account and allow the Drive permission.
3. The screen shows the account and "No backup yet". That line also proves the Drive API answers.
4. Close the app and open it again: the account is still connected.
5. Press **Disconnect**: the screen returns to the Connect button.

If Connect fails at once on a build that signs in with Google normally, check step 2. If Google
sign-in also fails, check step 4.

## Good to know

- "Back up now" stays off until the app has real contents to back up.
- Disconnecting, or signing out of the app, keeps the files in Drive.
- The person can delete the hidden data themselves in Drive: **Settings → Manage apps**. It cannot
  be restored after that.
- The backup counts towards the person's own Google storage.

## For developers

`src/features/backup/api.ts` is the only place that talks to Google's library. It uses the Google
Sign-In library the app already has (`@react-native-google-signin/google-signin`). Google calls the
Android SDK behind it outdated and recommends `AuthorizationClient`; moving to it needs native code
and a new build, and should happen before the library stops working.
